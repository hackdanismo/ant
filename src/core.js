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
            // Call the callback with the element as its context and pass the element and index.
            // Check whether the callback explicitly returns false.
            if (callback.call(element, element, index) === false) {
                // Stop iterating through the remaining elements.
                break;
            }
        }

        // Return the current Ant instance to support method chaining.
        return this;
    }
}

// Define a factory function to create Ant instances without using 'new'.
function ant(selector) {
    // Create and return a new Ant instance using the supplied selector.
    return new Ant(selector);
}

// Define an extension mechanism to register additional Ant instance methods.
ant.extend = function(methods) {
    // Convert the supplied object's enumerable string-keyed properties into [name, method] pairs.
    const entries = Object.entries(methods);

    // Validate every supplied method before registering any of them.
    for (const [name, method] of entries) {
        // Prevent existing prototype properties and the elements property from being overwritten.
        if (name in Ant.prototype || name === 'elements') {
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
        // Define the method on the prototype so all Ant instances can access it.
        Object.defineProperty(Ant.prototype, name, {
            // Assign the supplied function as the method's value.
            value: method,

            // Allow the method to be reassigned.
            writable: true,

            // Allow the method to be reconfigured or deleted.
            configurable: true,

            // Exclude the method from enumeration, consistent with native class methods.
            enumerable: false
        });
    }

    // Return the ant factory function to support chained extension registration.
    return ant;
};