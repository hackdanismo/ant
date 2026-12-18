// Define the Ant class to manage a collection of DOM elements.
class Ant {
    // Initialise a new Ant instance using the provided selector.
    constructor(selector) {
        // Check whether the selector is null or undefined.
        if (selector == null) {
            // Initialise an empty collection when no selector is provided.
            this.elements = [];

        // Check whether the selector is a CSS selector string.
        } else if (typeof selector === 'string') {
            // Find all matching elements and convert the NodeList into an array.
            this.elements = Array.from(document.querySelectorAll(selector));

        // Check whether the selector is a DOM node or the window object.
        } else if (selector instanceof Node || selector === window) {
            // Wrap the individual node or window object in an array.
            this.elements = [selector];

        // Handle other inputs, such as arrays, NodeLists and HTMLCollections.
        } else {
            // Convert the supplied iterable or array-like object into an array.
            this.elements = Array.from(selector);
        }
    }

    // Define a getter to access the number of elements in the collection.
    get length() {
        // Return the current length of the elements array.
        return this.elements.length;
    }

    // Implement the iterable protocol to support native JavaScript iteration.
    [Symbol.iterator]() {
        // Return the underlying array's iterator.
        return this.elements[Symbol.iterator]();
    }

    // Define a method to execute a callback for each element in the collection.
    each(callback) {
        // Check whether the supplied callback is a function.
        if (typeof callback !== 'function') {
            // Throw a TypeError if the callback is invalid.
            throw new TypeError('Ant: Callback must be a function.');
        }

        // Iterate through the collection, retrieving each index and element.
        for (const [index, element] of this.elements.entries()) {
            // Execute the callback and check whether it explicitly returns false.
            if (callback.call(element, element, index) === false) {
                // Stop iterating through the remaining elements.
                break;
            }
        }

        // Return the current Ant instance to support method chaining.
        return this;
    }
}

// Define the Colony class to manage a live collection of DOM elements.
class Colony extends Ant {
    // Store the CSS selector used to identify colony members.
    #selector;

    // Store the container being observed for DOM changes.
    #root;

    // Store the MutationObserver responsible for monitoring DOM changes.
    #observer;

    // Store the current colony members for efficient membership checks.
    #members = new Set();

    // Store callbacks that should execute when elements join the colony.
    #actions = [];

    // Store callbacks that should execute when elements leave the colony.
    #leaveCallbacks = [];

    // Store cleanup functions associated with individual colony members.
    #cleanups = new Map();

    // Track whether the colony is currently observing DOM changes.
    #connected = true;

    // Initialise a new colony using a CSS selector and optional container.
    constructor(selector, root = document) {
        // Initialise the inherited Ant collection.
        super();

        // Validate the supplied CSS selector.
        if (typeof selector !== 'string' || !selector.trim()) {
            // Throw a TypeError if the selector is invalid.
            throw new TypeError('Ant: Colony selector must be a non-empty string.');
        }

        // Validate the supplied observation container.
        if (
            !(root instanceof Element) &&
            !(root instanceof Document) &&
            !(root instanceof DocumentFragment)
        ) {
            // Throw a TypeError if the container is invalid.
            throw new TypeError('Ant: Invalid colony root.');
        }

        // Store the supplied CSS selector.
        this.#selector = selector;

        // Store the supplied observation container.
        this.#root = root;

        // Find all existing elements matching the selector.
        this.elements = Array.from(this.#root.querySelectorAll(this.#selector));

        // Register the existing elements as colony members.
        this.#members = new Set(this.elements);

        // Create an observer to detect changes within the container.
        this.#observer = new MutationObserver(() => {
            // Update colony membership after each batch of DOM changes.
            this.refresh();
        });

        // Begin observing the container for relevant DOM changes.
        this.#observer.observe(this.#root, {
            // Detect elements being added or removed.
            childList: true,

            // Observe all descendants within the container.
            subtree: true,

            // Detect attribute changes that may affect selector matching.
            attributes: true,

            // Detect text changes that may affect selectors such as :empty.
            characterData: true
        });
    }

    // Define a getter to determine whether the colony is being observed.
    get connected() {
        // Return the current observation status.
        return this.#connected;
    }

    // Execute a registered action for an individual colony member.
    #execute(action, element, index) {
        // Execute the callback using the element as its context.
        const result = action.callback.call(element, element, index);

        // Check whether an enter callback returned a cleanup function.
        if (action.cleanup && typeof result === 'function') {
            // Create a cleanup collection if one does not already exist.
            if (!this.#cleanups.has(element)) {
                // Initialise an empty array for the element's cleanup functions.
                this.#cleanups.set(element, []);
            }

            // Store the cleanup function for when the element leaves.
            this.#cleanups.get(element).push(result);
        }

        // Return the callback result to support early termination.
        return result;
    }

    // Register an action for existing and future colony members.
    #register(callback, cleanup = false) {
        // Validate the supplied callback.
        if (typeof callback !== 'function') {
            // Throw a TypeError if the callback is invalid.
            throw new TypeError('Ant: Callback must be a function.');
        }

        // Prevent actions from being registered on a disconnected colony.
        if (!this.#connected) {
            // Throw an error if the colony has been disconnected.
            throw new Error('Ant: Colony has been disconnected.');
        }

        // Create an action containing the callback and cleanup preference.
        const action = { callback, cleanup };

        // Store the action for future colony members.
        this.#actions.push(action);

        // Execute the action for all existing colony members.
        super.each((element, index) => {
            // Execute the registered action.
            const result = this.#execute(action, element, index);

            // Preserve early termination for each() callbacks.
            if (!cleanup && result === false) {
                return false;
            }
        });

        // Return the current colony to support method chaining.
        return this;
    }

    // Override the inherited each method to support future colony members.
    each(callback) {
        // Register the callback as a persistent colony action.
        return this.#register(callback);
    }

    // Register a callback for elements entering the colony.
    enter(callback) {
        // Register the callback with support for cleanup functions.
        return this.#register(callback, true);
    }

    // Register a callback for elements leaving the colony.
    leave(callback) {
        // Validate the supplied callback.
        if (typeof callback !== 'function') {
            // Throw a TypeError if the callback is invalid.
            throw new TypeError('Ant: Callback must be a function.');
        }

        // Prevent callbacks from being registered after disconnection.
        if (!this.#connected) {
            // Throw an error if the colony has been disconnected.
            throw new Error('Ant: Colony has been disconnected.');
        }

        // Store the callback for departing colony members.
        this.#leaveCallbacks.push(callback);

        // Return the current colony to support method chaining.
        return this;
    }

    // Execute and remove cleanup functions for an individual element.
    #cleanup(element) {
        // Retrieve the cleanup functions associated with the element.
        const cleanups = this.#cleanups.get(element);

        // Stop if the element has no registered cleanup functions.
        if (!cleanups) {
            return;
        }

        // Remove the stored cleanup functions before executing them.
        this.#cleanups.delete(element);

        // Iterate through each registered cleanup function.
        for (const cleanup of cleanups) {
            // Execute the cleanup function using the element as its context.
            cleanup.call(element, element);
        }
    }

    // Refresh the colony's membership against the current DOM.
    refresh() {
        // Ignore refresh requests after the colony has been disconnected.
        if (!this.#connected) {
            return this;
        }

        // Find all elements currently matching the colony selector.
        const elements = Array.from(
            this.#root.querySelectorAll(this.#selector)
        );

        // Create a set containing the updated colony members.
        const members = new Set(elements);

        // Store the previous colony members for comparison.
        const previousMembers = this.#members;

        // Store the previous element order for leave callbacks.
        const previousElements = this.elements;

        // Update the colony's element collection.
        this.elements = elements;

        // Update the colony's membership set.
        this.#members = members;

        // Iterate through the previous colony members.
        for (const [index, element] of previousElements.entries()) {
            // Check whether the element has left the colony.
            if (!members.has(element)) {
                // Execute any cleanup functions associated with the element.
                this.#cleanup(element);

                // Iterate through the registered leave callbacks.
                for (const callback of this.#leaveCallbacks) {
                    // Execute the callback using the departing element as its context.
                    callback.call(element, element, index);
                }
            }
        }

        // Iterate through the updated colony members.
        for (const [index, element] of elements.entries()) {
            // Check whether the element is a new colony member.
            if (!previousMembers.has(element)) {
                // Iterate through the registered colony actions.
                for (const action of this.#actions) {
                    // Execute the action for the new colony member.
                    this.#execute(action, element, index);
                }
            }
        }

        // Return the current colony to support method chaining.
        return this;
    }

    // Stop observing DOM changes and release colony resources.
    disconnect() {
        // Prevent the colony from being disconnected multiple times.
        if (!this.#connected) {
            return this;
        }

        // Stop the MutationObserver from monitoring DOM changes.
        this.#observer.disconnect();

        // Mark the colony as disconnected.
        this.#connected = false;

        // Iterate through all current colony members.
        for (const element of this.#members) {
            // Execute any registered cleanup functions.
            this.#cleanup(element);
        }

        // Remove all stored colony members.
        this.#members.clear();

        // Remove all registered colony actions.
        this.#actions.length = 0;

        // Remove all registered leave callbacks.
        this.#leaveCallbacks.length = 0;

        // Remove any remaining cleanup references.
        this.#cleanups.clear();

        // Clear the inherited element collection.
        this.elements = [];

        // Release the reference to the observation container.
        this.#root = null;

        // Release the reference to the MutationObserver.
        this.#observer = null;

        // Return the current colony to support method chaining.
        return this;
    }
}

// Define a factory function to create Ant instances without using 'new'.
function ant(selector) {
    // Create and return a new Ant instance using the supplied selector.
    return new Ant(selector);
}

// Define a factory function to create live colonies.
ant.colony = function(selector, root = document) {
    // Create and return a new Colony instance.
    return new Colony(selector, root);
};

// Define an extension mechanism to register additional Ant instance methods.
ant.extend = function(methods) {
    // Convert the supplied object's properties into name and method pairs.
    const entries = Object.entries(methods);

    // Validate every supplied method before registering any of them.
    for (const [name, method] of entries) {
        // Prevent existing Ant and Colony properties from being overwritten.
        if (name in Colony.prototype || name === 'elements') {
            // Throw an error if the supplied method name is already reserved.
            throw new Error(`Ant: Method "${name}" already exists.`);
        }

        // Check whether the supplied method is a function.
        if (typeof method !== 'function') {
            // Throw a TypeError if the supplied method is invalid.
            throw new TypeError(`Ant: "${name}" must be a function.`);
        }
    }

    // Iterate through the validated methods to register each extension.
    for (const [name, method] of entries) {
        // Define the method on the prototype for Ant and Colony instances.
        Object.defineProperty(Ant.prototype, name, {
            // Assign the supplied function as the method's value.
            value: method,

            // Allow the method to be reassigned.
            writable: true,

            // Allow the method to be reconfigured or deleted.
            configurable: true,

            // Exclude the method from enumeration.
            enumerable: false
        });
    }

    // Return the ant factory function to support chained extension registration.
    return ant;
};