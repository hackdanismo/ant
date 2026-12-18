class Ant {
    constructor(selector) {
        if (typeof selector === 'string') {
            this.elements = Array.from(document.querySelectorAll(selector));
        } else if (selector instanceof Element) {
            this.elements = [selector];
        } else {
            this.elements = Array.from(selector ?? []);
        }
    }

    each(callback) {
        this.elements.forEach((element, index) => {
            callback.call(element, element, index);
        });

        return this;
    }
}

function ant(selector) {
    return new Ant(selector);
}

ant.extend = function(methods) {
    const entries = Object.entries(methods);

    for (const [name, method] of entries) {
        if (name in Ant.prototype) {
            throw new Error(`Ant: Method "${name}" already exists.`);
        }

        if (typeof method !== 'function') {
            throw new Error(`Ant: "${name}" must be a function.`);
        }
    }

    for (const [name, method] of entries) {
        Ant.prototype[name] = method;
    }

    return ant;
};