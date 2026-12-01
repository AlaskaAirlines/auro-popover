import { html, LitElement } from "lit";

// MockFocusable: a custom element whose shadow DOM contains a focusable <button>.
// Used to verify that the popover component does not add tabindex to elements
// that already have keyboard-accessible content in their shadow DOM.
class MockFocusable extends HTMLElement {
  constructor() {
    super();
    const shadow = this.attachShadow({ mode: "open" });
    shadow.innerHTML = "<button>inner button</button>";
  }
}

if (!customElements.get("mock-focusable")) {
  customElements.define("mock-focusable", MockFocusable);
}

// MockAsyncFocusable: a Lit element whose shadow <button> appears only after its
// first render, like auro-button. Verifies the popover waits for the render
// before deciding whether the trigger can take focus.
class MockAsyncFocusable extends LitElement {
  render() {
    return html`<button>inner button</button>`;
  }
}

if (!customElements.get("mock-async-focusable")) {
  customElements.define("mock-async-focusable", MockAsyncFocusable);
}

// MockTabindexSyncing: a Lit element that rewrites its inner button's tabindex
// whenever its own host tabindex changes. Guards against the popover's
// observer and the element's own tabindex management feeding each other.
// Stops reacting after 100 renders so a regression fails instead of hanging.
class MockTabindexSyncing extends LitElement {
  static get observedAttributes() {
    // biome-ignore lint/complexity/noThisInStatic: Lit builds its attribute list on the subclass, so `super` is required.
    return [...super.observedAttributes, "tabindex"];
  }

  constructor() {
    super();
    this.renderCount = 0;
  }

  attributeChangedCallback(name, oldValue, newValue) {
    super.attributeChangedCallback(name, oldValue, newValue);
    if (name === "tabindex" && this.renderCount < 100) {
      this.requestUpdate();
    }
  }

  render() {
    this.renderCount += 1;
    return html`<button tabindex="${this.hasAttribute("tabindex") ? "0" : "-1"}">inner button</button>`;
  }
}

if (!customElements.get("mock-tabindex-syncing")) {
  customElements.define("mock-tabindex-syncing", MockTabindexSyncing);
}

// MockNonFocusable: a custom element whose shadow DOM contains no focusable element.
// Used to verify that the popover component adds tabindex to custom elements
// that have no internal keyboard-accessible content.
class MockNonFocusable extends HTMLElement {
  constructor() {
    super();
    const shadow = this.attachShadow({ mode: "open" });
    shadow.innerHTML = "<span>icon</span>";
  }
}

if (!customElements.get("mock-non-focusable")) {
  customElements.define("mock-non-focusable", MockNonFocusable);
}

// MockLateFocusable: base class for elements a test registers under a unique tag
// name only after the popover has rendered, like an auro-button loaded from a
// separate script. It is intentionally not defined here.
export class MockLateFocusable extends LitElement {
  render() {
    return html`<button>inner button</button>`;
  }
}
