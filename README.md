# Ant
Ant is a browser JavaScript library for working with groups of DOM elements. Use `ant()` for a one-time selection or `ant.colony()` to apply the same setup to elements that appear later.

```js
// Update the headings currently on the page.
ant('.heading').addClass('ready');

// Initialise existing cards and cards added later.
const cards = ant.colony('.card').addClass('ready');
```

Selection, iteration, colonies and extension registration live in `core.js`. The optional `ant.caste.js` extension supplies `addClass()` and `removeClass()`.

## Quick start

Save the core as `src/core.js` and the [class extension](#class-extension) as `src/extensions/ant.caste.js`. Create the following two files. No build step or package installation is required.

**index.html**

```html
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Ant cards</title>
    <style>
        .pending { opacity: 0.5; }
        .ready { color: darkgreen; }
    </style>
    <script src="src/core.js" defer></script>
    <script src="src/extensions/ant.caste.js" defer></script>
    <script src="src/app.js" defer></script>
</head>
<body>
    <button id="add" type="button">Add card</button>
    <section id="cards">
        <p class="card pending">Card 1</p>
    </section>
</body>
</html>
```

**src/app.js**

```js
const container = document.querySelector('#cards');
const cards = ant.colony('.card', container)
    .removeClass('pending')
    .addClass('ready');

document.querySelector('#add').addEventListener('click', () => {
    const card = document.createElement('p');
    card.className = 'card pending';
    card.textContent = `Card ${container.children.length + 1}`;
    container.append(card);
});
```

Open `index.html` and click **Add card**. The first card and every new card should appear in green with `class="card ready"`. The click handler only inserts the card. The colony handles both class changes.

Keep the three external scripts in the order shown. With `defer`, they run after HTML parsing in document order. An inline script at the end of the body can run before the deferred core and cause `ant is not defined`. If you use inline code, wrap it in a `DOMContentLoaded` listener.

## Static collections

### Select elements with `ant(selector)`

Each call returns a new Ant collection. A CSS selector searches the document once. Adding or removing matching elements later leaves the collection's membership unchanged.

| Input | Example | Result |
| --- | --- | --- |
| CSS selector | `ant('.card')` | All current matches in document order |
| DOM node | `ant(document.body)` | A collection containing that node |
| Document or window | `ant(document)`, `ant(window)` | A collection containing the supplied object |
| Iterable or array-like object | `ant(container.children)`, `ant([a, b])` | An array copy of its entries |
| Another collection | `ant(cards)` | A static snapshot of the same element references |
| Omitted, `null` or `undefined` | `ant()` | An empty collection |

A valid selector with no matches returns an empty collection. Invalid CSS selectors throw a browser `SyntaxError`.

### Read and iterate

```js
const headings = ant('h1, h2');

console.log(headings.length);      // Number of selected elements
console.log(headings.elements[0]); // First element, or undefined

for (const heading of headings) {
    console.log(heading.textContent);
}

const copy = [...headings];
```

Treat `elements` as read-only, especially on a colony. A refresh replaces the array. Use the collection itself to read the latest membership.

### Run a callback with `each(callback)`

```js
ant('.card').each(function (element, index) {
    console.log(index, this === element); // The index starts at 0.
    if (element.hasAttribute('data-stop')) {
        return false;
    }
});
```

Ant calls the function with the element and its index. A regular function also receives the element as `this`. Use an arrow function if you only need the arguments. Only an explicit `false` stops the current pass. The method returns the collection for chaining. A non-function callback throws a `TypeError`, even on an empty collection.

## Live colonies

### Create a colony with `ant.colony(selector, root = document)`

A colony selects existing matches immediately and uses a `MutationObserver` to track changes. It can start empty. Supply a non-empty CSS selector and, optionally, an `Element`, `Document` or `DocumentFragment` as the root. An element root limits membership to its descendants and excludes the root itself.

```js
const panel = document.querySelector('#cards');
const enabled = ant.colony('.card[data-enabled="true"]', panel)
    .enter(card => card.classList.add('enabled'))
    .leave(card => card.classList.remove('enabled'));

const first = panel.querySelector('.card');
first.dataset.enabled = 'true';
enabled.refresh();           // Synchronise before reading the count.
console.log(enabled.length); // 1 in the quick-start example
```

Changing `data-enabled` to `"false"` makes the card leave on the next refresh, even if it stays in the DOM.

### Choose a lifecycle method

| Method | Current members | Future changes |
| --- | --- | --- |
| `each(callback)` | Runs immediately | Runs for every new member |
| `enter(callback)` | Runs immediately | Runs on entry and can return a cleanup function |
| `leave(callback)` | Waits for a departure | Runs after cleanup when a member stops matching or leaves the root |

Callbacks receive `(element, index)`. The index for a departing member is its previous position. Entry actions run in registration order. A member that stays in the colony keeps its setup when other elements change or it moves within the root.

On a colony, returning `false` from `each()` stops only the initial pass. The callback remains registered. For a one-time operation on current members, use `for...of` or `ant(cards).each(callback)`.

### Clean up event listeners

Return a function from `enter()` to release resources when a member leaves or the colony disconnects. This example uses the browser's event API.

```js
const buttons = ant.colony('button[data-toggle]')
    .enter(button => {
        function toggle() {
            button.classList.toggle('active');
        }

        button.addEventListener('click', toggle);
        return () => button.removeEventListener('click', toggle);
    })
    .leave(button => {
        button.classList.remove('active');
    });
```

If a button leaves and later rejoins, Ant removes the old listener before the next setup. Only `enter()` stores returned cleanup functions.

### Refresh and disconnect

| Member | Behaviour |
| --- | --- |
| `cards.length` | Number of members at the last refresh |
| `cards.connected` | Whether the colony is observing changes |
| `cards.refresh()` | Rechecks membership synchronously and returns the colony |
| `cards.disconnect()` | Stops observation, runs cleanups, clears members and callbacks, and returns the colony |

Automatic updates are asynchronous. Ant rechecks the root after each batch of child, attribute or text mutations. An element removed and reinserted before the same refresh may stay a member throughout. For large pages, choose the smallest suitable root. For changes such as focus that may produce no DOM mutation, call `refresh()` when needed.

Call `cards.disconnect()` when the view is no longer needed. Disconnection is permanent. It runs cleanup functions **without calling** `leave()`. Repeated calls to `disconnect()` or `refresh()` then do nothing. Registering further actions throws an error. Create a new colony to resume observation.

## Class extension

Save this file as **src/extensions/ant.caste.js** and load it once after the core.

```js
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
```

Both methods return the collection. Pass one non-empty class name per call, without a leading dot or whitespace. Use these methods on elements with a `classList`. Objects such as `window` and `document` lack that property.

```js
ant('.heading')
    .addClass('visible')
    .addClass('highlighted')
    .removeClass('hidden');
```

Adding an existing class or removing an absent class is safe. Other classes are preserved.

On a colony, class changes run once per entry. Removing `ready` manually from a card that still matches `.card` will leave it without `ready` until it rejoins. Classes also remain on departure unless you remove them explicitly.

```js
const featured = ant.colony('.card[data-featured]')
    .addClass('highlighted')
    .leave(card => card.classList.remove('highlighted'));
```

Avoid rules that repeatedly change their own membership. For example, selecting `.card:not(.ready)`, adding `ready` on entry and removing it on departure creates a loop.

## Write an extension with `ant.extend(methods)`

Define methods using regular method syntax so `this` refers to the collection. Return `this.each(...)` to support chaining and automatic setup of future colony members.

```js
ant.extend({
    setTitle(text) {
        return this.each(element => {
            element.title = text;
        });
    }
});

ant('.heading').setTitle('Page heading');
const help = ant.colony('.help').setTitle('Show help');
```

Ant validates every entry before registering any methods. Non-function values throw a `TypeError`. Duplicate names, inherited properties, colony methods and `elements` are reserved and throw an `Error`.

Registered methods are available on existing and future Ant and Colony instances. A method that iterates directly over `this.elements` processes only the current array. Use `this.each()` for persistent colony actions or `enter()` for setup that needs cleanup. The registration call returns `ant`, so you can chain additional `extend()` calls.
