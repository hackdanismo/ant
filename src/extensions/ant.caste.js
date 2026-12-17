// ant.caste.js
// Class manipulation extension for the ant core file.

ant.extend({
    addClass(className) {
        return this.each(element => {
            element.classList.add(className);
        });
    },

    removeClass(className) {
        return this.each(element => {
            element.classList.remove(className);
        });
    }
});