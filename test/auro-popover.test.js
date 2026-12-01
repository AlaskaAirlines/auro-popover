import { elementUpdated, expect, fixture, html } from "@open-wc/testing";
import "../src/registered";
import "./shadow-popover.fixture";
import "./trigger-mocks.fixture";
import { MockLateFocusable } from "./trigger-mocks.fixture";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Render a standard auro-popover with an auro-button trigger.
 * Used by visibility tests that need a fully connected popover.
 */
async function getFixture() {
  return fixture(html`
    <auro-popover>
      tooltip text
      <auro-button slot="trigger">trigger text</auro-button>
    </auro-popover>
  `);
}

/**
 * Assert that the popover is currently shown.
 */
function expectPopoverShown(el) {
  expect(el.isPopoverVisible).to.equal(true);
}

/**
 * Assert that the popover is currently hidden.
 */
function expectPopoverHidden(el) {
  expect(el.isPopoverVisible).to.equal(false);
}

/**
 * Whether the current environment supports the native Popover API. Tests that
 * assert on the `:popover-open` pseudo-class must guard on this — `matches()`
 * throws a SyntaxError against the unknown selector on non-supporting engines,
 * which would crash the whole suite instead of skipping the assertion.
 */
const supportsPopoverAPI =
  typeof HTMLElement !== "undefined" &&
  typeof HTMLElement.prototype.showPopover === "function";

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
// Verifies the component registers correctly in the custom element registry
// and can be created in the document without errors.

describe("auro-popover — registration", () => {
  it("is accessible", async () => {
    const el = await fixture(html`
      <auro-popover>
        Additional information about this item.
        <auro-button slot="trigger">More info</auro-button>
      </auro-popover>
    `);

    await expect(el).to.be.accessible();
  });

  it("custom element is defined", async () => {
    const el = await Boolean(customElements.get("auro-popover"));

    await expect(el).to.be.true;
  });

  it("web component is successfully created in the document", async () => {
    // This test fails when attributes are put onto the component before it is attached to the DOM
    const el = document.createElement("auro-popover");

    await expect(el.localName).to.equal("auro-popover");
  });
});

// ---------------------------------------------------------------------------
// Trigger resolution
// ---------------------------------------------------------------------------
// Verifies the component correctly resolves its trigger element via the
// trigger slot, the for attribute (light DOM and shadow DOM), and handles
// the edge case where no trigger is present without throwing.

describe("auro-popover — trigger resolution", () => {
  it("finds trigger in slot", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);
    const button = el.querySelector("auro-button");

    expect(el.trigger).to.eql(button);
  });

  it("finds trigger with id and for attributes", async () => {
    const el = await fixture(html`
      <auro-popover for="popover1">
        tooltip text
        <auro-button id="popover1" slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);
    const trigger = el.querySelector("auro-button");

    expect(el.trigger).to.eql(trigger);
  });

  it("finds trigger in shadow root using for attribute", async () => {
    const el = await fixture(html`
      <shadow-popover></shadow-popover>
    `);

    expect(el.popover.trigger).to.eql(el.trigger);
  });

  it("falls back to slot trigger when for attribute set but no element with given id", async () => {
    // This test case covers frameworks like Svelte where id could be set as a property on a custom element
    const el = await fixture(html`
      <auro-popover for="test">
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);
    const button = el.querySelector("auro-button");

    expect(el.trigger).to.eql(button);
  });

  it("does not throw when no trigger is provided", async () => {
    // Verifies the early-return guard in firstUpdated() — if neither the for
    // attribute nor the trigger slot resolves an element, the component exits
    // cleanly rather than throwing on trigger property access.
    const el = await fixture(html`<auro-popover>tooltip text</auro-popover>`);

    expect(el).to.exist;
  });

  it("does not throw when touchstart fires with no trigger", async () => {
    // touchstart → toggle() is registered in connectedCallback regardless of
    // whether a trigger resolves. Verifies the toggle() popper guard prevents
    // a throw when the component is uninitialized.
    const el = await fixture(html`<auro-popover>tooltip text</auro-popover>`);

    expect(() => el.dispatchEvent(new Event("touchstart"))).to.not.throw();
  });

  it("does not throw when toggleShow is called with no trigger", async () => {
    // Covers the toggleShow() popper guard — the method can be called directly
    // even though event handlers that invoke it are only registered with a trigger.
    const el = await fixture(html`<auro-popover>tooltip text</auro-popover>`);

    expect(() => el.toggleShow()).to.not.throw();
  });

  it("does not throw when toggleHide is called with no trigger", async () => {
    // Covers the toggleHide() popper guard — state cleanup runs safely but
    // popper.hide() is skipped when the component is uninitialized.
    const el = await fixture(html`<auro-popover>tooltip text</auro-popover>`);

    expect(() => el.toggleHide()).to.not.throw();
  });

  it("does not throw when boundary is set with no trigger", async () => {
    // Covers the updated() popper guard — setting boundary after mount on a
    // no-trigger popover should be silently ignored rather than throw.
    const container = await fixture(html`
      <div>
        <div id="boundary"></div>
        <auro-popover>tooltip text</auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");
    const boundary = container.querySelector("#boundary");

    popover.boundary = boundary;

    // If updated() throws against an undefined popper, the promise rejects and the test fails.
    await elementUpdated(popover);
    expect(popover).to.exist;
  });
});

// ---------------------------------------------------------------------------
// aria-description
// ---------------------------------------------------------------------------
// Verifies aria-description (ARIA 1.3) is correctly set on the trigger so
// screen readers announce popover content on focus. Also verifies that the
// description stays in sync when slot content changes and is removed cleanly
// on disconnect so stale descriptions don't persist on reused trigger elements.

describe("auro-popover — aria-description", () => {
  it("sets aria-description on trigger with popover slot content", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);
    const trigger = el.querySelector("auro-button");

    expect(trigger.getAttribute("aria-description")).to.equal("tooltip text");
  });

  it("updates aria-description on trigger when slot content changes", async () => {
    const container = await fixture(html`
      <auro-popover>
        initial tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);

    const trigger = container.querySelector("auro-button");
    const slot = container.shadowRoot.querySelector("slot:not([name])");

    expect(trigger.getAttribute("aria-description")).to.equal(
      "initial tooltip text",
    );

    // Set up a promise to wait for slotchange
    const slotChange = new Promise((resolve) => {
      slot.addEventListener("slotchange", resolve, { once: true });
    });

    // Replace the slot content with a new text node
    const newText = document.createTextNode("updated tooltip text");
    container.insertBefore(newText, container.querySelector("auro-button"));

    container.childNodes.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE && n.textContent.includes("initial")) {
        n.remove();
      }
    });

    // Wait for the actual signal your component uses
    await slotChange;

    expect(trigger.getAttribute("aria-description")).to.equal(
      "updated tooltip text",
    );
  });

  it("removes aria-description from trigger on disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      </div>
    `);
    const trigger = container.querySelector("auro-button");
    const popover = container.querySelector("auro-popover");

    expect(trigger.getAttribute("aria-description")).to.equal("tooltip text");

    container.removeChild(popover);

    expect(trigger.hasAttribute("aria-description")).to.be.false;
  });
});

// ---------------------------------------------------------------------------
// Screen reader accessibility
// ---------------------------------------------------------------------------
// Verifies that both button and non-button triggers satisfy the full
// accessibility contract: keyboard reachable, accessible name present, and
// aria-description set — ensuring screen readers can announce the popover
// content without requiring the popover to be visually opened.

describe("auro-popover — screen reader accessibility", () => {
  it("button trigger has accessible name and description", async () => {
    const el = await fixture(html`
      <auro-popover>
        Additional flight information.
        <button slot="trigger">Flight details</button>
      </auro-popover>
    `);
    const trigger = el.querySelector("button");

    await expect(el).to.be.accessible();
    expect(trigger.tabIndex).to.be.gte(0);
    expect(trigger.textContent.trim()).to.equal("Flight details");
    expect(trigger.getAttribute("aria-description")).to.equal(
      "Additional flight information.",
    );
  });

  it("non-button native trigger is fully accessible after component connects", async () => {
    const el = await fixture(html`
      <auro-popover>
        Most Valuable Passenger — mid-tier elite status.
        <abbr slot="trigger">MVP</abbr>
      </auro-popover>
    `);
    const trigger = el.querySelector("abbr");

    await expect(el).to.be.accessible();
    expect(trigger.getAttribute("tabindex")).to.equal("0");
    expect(trigger.textContent.trim()).to.equal("MVP");
    expect(trigger.getAttribute("aria-description")).to.equal(
      "Most Valuable Passenger — mid-tier elite status.",
    );
  });
});

// ---------------------------------------------------------------------------
// Auto-tabindex
// ---------------------------------------------------------------------------
// Verifies the component automatically adds tabindex="0" to triggers that
// are not natively focusable and have no internal focusable shadow DOM
// descendant (e.g. auro-icon, abbr). Ensures author-set tabindex values
// are respected, double tab stops are avoided for elements like auro-button,
// and auto-added tabindex is removed cleanly on disconnect.

describe("auro-popover — auto-tabindex", () => {
  it("adds tabindex to non-focusable native trigger element", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <abbr slot="trigger">MVP</abbr>
      </auro-popover>
    `);
    const abbr = el.querySelector("abbr");

    expect(abbr.getAttribute("tabindex")).to.equal("0");
  });

  it("does not add tabindex to natively focusable trigger", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const button = el.querySelector("button");

    expect(button.hasAttribute("tabindex")).to.be.false;
  });

  it("does not override author-set tabindex on trigger", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <abbr slot="trigger" tabindex="-1">MVP</abbr>
      </auro-popover>
    `);
    const abbr = el.querySelector("abbr");

    expect(abbr.getAttribute("tabindex")).to.equal("-1");
  });

  it("adds tabindex to custom element with no internal focusable content", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-non-focusable slot="trigger"></mock-non-focusable>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-non-focusable");

    expect(trigger.getAttribute("tabindex")).to.equal("0");
  });

  it("does not add tabindex to custom element whose shadow DOM contains a focusable element", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-focusable slot="trigger"></mock-focusable>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-focusable");

    expect(trigger.hasAttribute("tabindex")).to.be.false;
  });

  it("does not add tabindex to element with focusable light DOM child", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><a href="#">link trigger</a></div>
      </auro-popover>
    `);
    const trigger = el.querySelector("div");

    expect(trigger.hasAttribute("tabindex")).to.be.false;
  });

  it("shows popover when focusable light DOM child receives focus", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><a href="#">link trigger</a></div>
      </auro-popover>
    `);
    const anchor = el.querySelector("a");

    expectPopoverHidden(el);
    anchor.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expectPopoverShown(el);
  });

  it("sets aria-description on focusable light DOM child, not wrapper", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><a href="#">link trigger</a></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");
    const anchor = el.querySelector("a");

    expect(wrapper.hasAttribute("aria-description")).to.be.false;
    expect(anchor.getAttribute("aria-description")).to.equal("tooltip text");
  });

  it("sets aria-description on shadow DOM focusable element inside custom-element trigger", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-focusable slot="trigger"></mock-focusable>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-focusable");
    const innerButton = trigger.shadowRoot.querySelector("button");

    expect(trigger.hasAttribute("aria-description")).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  it("does not add tabindex to wrapper around custom element with focusable shadow DOM", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><mock-focusable></mock-focusable></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");

    expect(wrapper.hasAttribute("tabindex")).to.be.false;
  });

  // The trigger renders its shadow <button> only after its first update, which
  // can land after the popover's own first update. The check must wait for it.
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it("does not add tabindex to an async-rendering custom element trigger", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-async-focusable slot="trigger"></mock-async-focusable>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-async-focusable");

    await trigger.updateComplete;
    await settle();

    const innerButton = trigger.shadowRoot.querySelector("button");

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(el._addedTabIndex).to.be.false;
    expect(trigger.hasAttribute("aria-description")).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  it("does not add tabindex to a wrapper around an async-rendering custom element", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><mock-async-focusable></mock-async-focusable></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");
    const child = el.querySelector("mock-async-focusable");

    await child.updateComplete;
    await settle();

    const innerButton = child.shadowRoot.querySelector("button");

    expect(wrapper.hasAttribute("tabindex")).to.be.false;
    expect(el._addedTabIndex).to.be.false;
    expect(wrapper.hasAttribute("aria-description")).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  it("leaves no tabindex or aria-description when removed before an async trigger renders", async () => {
    const container = await fixture(html`<div></div>`);
    const popover = document.createElement("auro-popover");
    const trigger = document.createElement("mock-async-focusable");

    trigger.slot = "trigger";
    popover.append("tooltip text", trigger);
    container.append(popover);
    await popover.updateComplete;
    popover.remove();

    await trigger.updateComplete;
    await settle();

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(trigger.hasAttribute("aria-description")).to.be.false;
    expect(
      trigger.shadowRoot
        .querySelector("button")
        .hasAttribute("aria-description"),
    ).to.be.false;
  });

  it("removes its tabindex and moves aria-description when the trigger later gains focusable content", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger">plain text</div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");

    expect(wrapper.getAttribute("tabindex")).to.equal("0");
    expect(wrapper.getAttribute("aria-description")).to.equal("tooltip text");

    const link = document.createElement("a");
    link.href = "#";
    link.textContent = "link";
    wrapper.append(link);
    await settle();

    expect(wrapper.hasAttribute("tabindex")).to.be.false;
    expect(el._addedTabIndex).to.be.false;
    expect(wrapper.hasAttribute("aria-description")).to.be.false;
    expect(link.getAttribute("aria-description")).to.equal("tooltip text");
  });

  it("does not loop with a trigger that rewrites its inner tabindex when the host tabindex changes", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-tabindex-syncing slot="trigger"></mock-tabindex-syncing>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-tabindex-syncing");
    const original = el._updateAccessibility.bind(el);
    let runs = 0;

    el._updateAccessibility = () => {
      runs += 1;
      original();
    };

    await trigger.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 100));

    // The mock must have reacted to the host tabindex change, or the bounds
    // below would also pass for an update that does nothing.
    expect(trigger.renderCount).to.be.greaterThan(1);
    expect(trigger.hasAttribute("tabindex")).to.be.false;

    expect(runs).to.be.lessThan(5);
    expect(trigger.renderCount).to.be.lessThan(10);
  });

  it("adds tabindex when the inner button of a custom element trigger is disabled, and removes it when re-enabled", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <mock-async-focusable slot="trigger"></mock-async-focusable>
      </auro-popover>
    `);
    const trigger = el.querySelector("mock-async-focusable");

    await trigger.updateComplete;
    await settle();

    const innerButton = trigger.shadowRoot.querySelector("button");

    expect(trigger.hasAttribute("tabindex")).to.be.false;

    innerButton.disabled = true;
    await settle();

    expect(trigger.getAttribute("tabindex")).to.equal("0");
    expect(el._addedTabIndex).to.be.true;

    innerButton.disabled = false;
    await settle();

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(el._addedTabIndex).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  it("initializes when the trigger contains a reserved hyphenated element name", async () => {
    // whenDefined() rejects for names that can never be defined, such as
    // annotation-xml. That must not break setup or surface as an unhandled rejection.
    const rejections = [];
    const onRejection = (event) => {
      rejections.push(event.reason);
      event.preventDefault();
    };

    window.addEventListener("unhandledrejection", onRejection);

    try {
      const el = await fixture(html`
        <auro-popover>
          tooltip text
          <div slot="trigger"><annotation-xml>note</annotation-xml></div>
        </auro-popover>
      `);

      await settle();

      expect(el.popper).to.exist;
      expect(el.querySelector("div").getAttribute("tabindex")).to.equal("0");
      expect(rejections).to.have.lengthOf(0);
    } finally {
      window.removeEventListener("unhandledrejection", onRejection);
    }
  });

  // The trigger's element is registered only after the popover has rendered, so
  // at setup it has no shadow root and its first render is not a mutation the
  // observer can see.
  let lateTagCount = 0;
  const renderWithLateTrigger = async ({ wrapped }) => {
    lateTagCount += 1;
    const tag = `mock-late-focusable-${lateTagCount}`;
    const container = await fixture(html`<div></div>`);
    const popover = document.createElement("auro-popover");
    const late = document.createElement(tag);
    let trigger = late;

    if (wrapped) {
      trigger = document.createElement("div");
      trigger.append(late);
    }
    trigger.slot = "trigger";
    popover.append("tooltip text", trigger);
    container.append(popover);
    await popover.updateComplete;

    customElements.define(tag, class extends MockLateFocusable {});
    await late.updateComplete;
    await settle();

    return { popover, trigger, late };
  };

  it("does not add tabindex when the trigger element is defined after the popover renders", async () => {
    const { popover, trigger } = await renderWithLateTrigger({
      wrapped: false,
    });
    const innerButton = trigger.shadowRoot.querySelector("button");

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(popover._addedTabIndex).to.be.false;
    expect(trigger.hasAttribute("aria-description")).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  it("does not add tabindex to a wrapper around an element defined after the popover renders", async () => {
    const { popover, trigger, late } = await renderWithLateTrigger({
      wrapped: true,
    });
    const innerButton = late.shadowRoot.querySelector("button");

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(popover._addedTabIndex).to.be.false;
    expect(trigger.hasAttribute("aria-description")).to.be.false;
    expect(innerButton.getAttribute("aria-description")).to.equal(
      "tooltip text",
    );
  });

  for (const { attribute, remove, restore } of [
    {
      attribute: "hidden",
      remove: (link) => link.setAttribute("hidden", ""),
      restore: (link) => link.removeAttribute("hidden"),
    },
    {
      attribute: "inert",
      remove: (link) => link.setAttribute("inert", ""),
      restore: (link) => link.removeAttribute("inert"),
    },
    {
      attribute: "href",
      remove: (link) => link.removeAttribute("href"),
      restore: (link) => link.setAttribute("href", "#"),
    },
  ]) {
    it(`re-checks the trigger when a focusable child's ${attribute} attribute changes`, async () => {
      const el = await fixture(html`
        <auro-popover>
          tooltip text
          <div slot="trigger"><a href="#">link trigger</a></div>
        </auro-popover>
      `);
      const wrapper = el.querySelector("div");
      const link = el.querySelector("a");

      expect(wrapper.hasAttribute("tabindex")).to.be.false;

      remove(link);
      await settle();

      expect(wrapper.getAttribute("tabindex")).to.equal("0");

      restore(link);
      await settle();

      expect(wrapper.hasAttribute("tabindex")).to.be.false;
      expect(link.getAttribute("aria-description")).to.equal("tooltip text");
    });
  }

  it("does nothing when the popover is removed before a late element is defined", async () => {
    lateTagCount += 1;
    const tag = `mock-late-focusable-${lateTagCount}`;
    const container = await fixture(html`<div></div>`);
    const popover = document.createElement("auro-popover");
    const late = document.createElement(tag);

    late.slot = "trigger";
    popover.append("tooltip text", late);
    container.append(popover);
    await popover.updateComplete;
    popover.remove();

    customElements.define(tag, class extends MockLateFocusable {});
    await late.updateComplete;
    await settle();

    // A detached element never renders, so there is no inner button to check.
    // If the definition callback still ran, it would put tabindex back on the host.
    expect(late.hasAttribute("tabindex")).to.be.false;
    expect(late.hasAttribute("aria-description")).to.be.false;
  });

  it("does not re-arm the setup when the popover is moved before a late element is defined", async () => {
    lateTagCount += 1;
    const tag = `mock-late-focusable-${lateTagCount}`;
    const container = await fixture(html`<div></div>`);
    const popover = document.createElement("auro-popover");
    const late = document.createElement(tag);

    late.slot = "trigger";
    popover.append("tooltip text", late);
    container.append(popover);
    await popover.updateComplete;

    // Move the popover: it disconnects, then connects again before the
    // pending definition resolves.
    popover.remove();
    container.append(popover);

    customElements.define(tag, class extends MockLateFocusable {});
    await late.updateComplete;
    await settle();

    // The setup was torn down on disconnect and isn't restored, so the
    // definition callback must not put aria-description on the new button.
    expect(
      late.shadowRoot.querySelector("button").hasAttribute("aria-description"),
    ).to.be.false;
  });

  it("shows popover when custom element child in wrapper receives focus", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><mock-focusable></mock-focusable></div>
      </auro-popover>
    `);
    const customChild = el.querySelector("mock-focusable");
    const shadowButton = customChild.shadowRoot.querySelector("button");

    expectPopoverHidden(el);
    // Dispatch from the actual shadow DOM control to test real focus path.
    shadowButton.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    expectPopoverShown(el);
  });

  it("removes auto-added tabindex from trigger on disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <abbr slot="trigger">MVP</abbr>
        </auro-popover>
      </div>
    `);
    const abbr = container.querySelector("abbr");
    const popover = container.querySelector("auro-popover");

    expect(abbr.getAttribute("tabindex")).to.equal("0");

    container.removeChild(popover);

    expect(abbr.hasAttribute("tabindex")).to.be.false;
  });

  it("does not remove author-set tabindex from trigger on disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <abbr slot="trigger" tabindex="0">MVP</abbr>
        </auro-popover>
      </div>
    `);
    const abbr = container.querySelector("abbr");
    const popover = container.querySelector("auro-popover");

    container.removeChild(popover);

    expect(abbr.getAttribute("tabindex")).to.equal("0");
  });

  it("adds tabindex when native child has tabindex=-1 (not keyboard-reachable)", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><button tabindex="-1">unreachable</button></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");

    expect(wrapper.getAttribute("tabindex")).to.equal("0");
  });

  it("adds tabindex when child is hidden", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><button hidden>hidden btn</button></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");

    expect(wrapper.getAttribute("tabindex")).to.equal("0");
  });

  it("adds tabindex when child is inside inert subtree", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><span inert><a href="#">inert link</a></span></div>
      </auro-popover>
    `);
    const wrapper = el.querySelector("div");

    expect(wrapper.getAttribute("tabindex")).to.equal("0");
  });

  // A container outside the trigger can't change whether the trigger has its own
  // focusable control, and the observer can't see that container change. These
  // tests fail if the reachability check walks above the trigger again.
  it("does not add tabindex when the popover sits in a hidden container that is shown later", async () => {
    const panel = await fixture(html`
      <div hidden>
        <auro-popover>
          tooltip text
          <mock-focusable slot="trigger"></mock-focusable>
        </auro-popover>
      </div>
    `);
    const trigger = panel.querySelector("mock-focusable");

    await settle();
    expect(trigger.hasAttribute("tabindex")).to.be.false;

    panel.hidden = false;
    await settle();

    expect(trigger.hasAttribute("tabindex")).to.be.false;
    expect(
      trigger.shadowRoot
        .querySelector("button")
        .getAttribute("aria-description"),
    ).to.equal("tooltip text");
  });

  it("keeps a correctly set-up trigger free of tabindex when it changes while an ancestor is inert", async () => {
    const app = await fixture(html`
      <main>
        <auro-popover>
          tooltip text
          <mock-focusable slot="trigger"></mock-focusable>
        </auro-popover>
      </main>
    `);
    const trigger = app.querySelector("mock-focusable");

    await settle();
    expect(trigger.hasAttribute("tabindex")).to.be.false;

    // A modal opens and makes the page inert, then the trigger's content changes.
    app.inert = true;
    trigger.append(document.createTextNode(" label"));
    await settle();
    expect(trigger.hasAttribute("tabindex")).to.be.false;

    // The modal closes. Nothing re-checks, so a stale tabindex would stay.
    app.inert = false;
    await settle();
    expect(trigger.hasAttribute("tabindex")).to.be.false;
  });
});

// ---------------------------------------------------------------------------
// Shadow DOM structure
// ---------------------------------------------------------------------------
// Verifies the required shadow DOM shape is present and correct. Guards
// against regressions where refactoring might accidentally remove the
// aria-hidden attribute, re-introduce aria-live (non-functional with
// display:none), or break the presentation role on the trigger wrapper.

describe("auro-popover — shadow DOM structure", () => {
  it("popover content is delivered via slot inside the popover div", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const popoverDiv = el.shadowRoot.querySelector("#popover");
    const slot = popoverDiv.querySelector("slot:not([name])");

    expect(slot, "Expected a default slot inside #popover").to.exist;
    const assignedText = slot
      .assignedNodes({ flatten: true })
      .map((n) => n.textContent)
      .join("")
      .trim();
    expect(assignedText).to.equal("tooltip text");
    expect(el.shadowRoot.innerHTML).to.not.include("tooltip text");
  });

  it("popover div has aria-hidden='true'", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const popoverDiv = el.shadowRoot.querySelector("#popover");

    expect(popoverDiv.getAttribute("aria-hidden")).to.equal("true");
  });

  it("popover div aria-hidden syncs with visibility", async () => {
    const el = await getFixture();

    const popoverDiv = el.shadowRoot.querySelector("#popover");
    expect(popoverDiv.getAttribute("aria-hidden")).to.equal("true");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    expectPopoverShown(el);
    await el.updateComplete;
    expect(popoverDiv.getAttribute("aria-hidden")).to.equal("false");

    el.dispatchEvent(new MouseEvent("mouseleave"));
    expectPopoverHidden(el);
    await el.updateComplete;
    expect(popoverDiv.getAttribute("aria-hidden")).to.equal("true");
  });

  it("trigger slot wrapper has role='presentation'", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const triggerWrapper = el.shadowRoot.querySelector(
      'slot[name="trigger"]',
    ).parentElement;

    expect(triggerWrapper.getAttribute("role")).to.equal("presentation");
  });

  it("host element has role='none'", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);

    expect(el.getAttribute("role")).to.equal("none");
  });

  it("does not override author-set role on host", async () => {
    const el = await fixture(html`
      <auro-popover role="region">
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);

    expect(el.getAttribute("role")).to.equal("region");
  });

  it("shadow DOM does not contain an aria-live attribute", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const liveRegion = el.shadowRoot.querySelector("[aria-live]");

    expect(
      liveRegion,
      "aria-live must not exist in shadow DOM — it does not fire on display:none elements",
    ).to.not.exist;
  });

  it("popover div has role='tooltip'", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const popoverDiv = el.shadowRoot.querySelector("#popover");

    expect(popoverDiv.getAttribute("role")).to.equal("tooltip");
  });

  it("role='tooltip' is maintained after popover shows", async () => {
    const el = await getFixture();
    const popoverDiv = el.shadowRoot.querySelector("#popover");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    expect(popoverDiv.getAttribute("role")).to.equal("tooltip");
  });

  it("role='tooltip' is maintained after popover hides", async () => {
    const el = await getFixture();
    const popoverDiv = el.shadowRoot.querySelector("#popover");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    el.dispatchEvent(new MouseEvent("mouseleave"));
    await el.updateComplete;

    expect(popoverDiv.getAttribute("role")).to.equal("tooltip");
  });

  it("data-show attribute value is 'true' when popover is visible", async () => {
    const el = await getFixture();

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    expect(el.getAttribute("data-show")).to.equal("true");
  });

  it("data-show attribute is removed when popover is hidden", async () => {
    const el = await getFixture();

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    el.dispatchEvent(new MouseEvent("mouseleave"));
    await el.updateComplete;

    expect(el.hasAttribute("data-show")).to.be.false;
  });
});

// ---------------------------------------------------------------------------
// CSS shadow parts
// ---------------------------------------------------------------------------
// The popover, arrow, and trigger wrapper are a documented styling contract
// (see @csspart tags on the class). Consumers style them from outside the
// shadow DOM, so silently renaming or dropping a part is a breaking change.
// These tests pin the part names and verify they survive a show/hide cycle,
// during which Popper destroys and re-creates its instance and rewrites the
// arrow's inline styles.

describe("auro-popover — CSS shadow parts", () => {
  it("popover div exposes part='popover'", async () => {
    const el = await getFixture();
    const popoverDiv = el.shadowRoot.querySelector("#popover");

    expect(popoverDiv.getAttribute("part")).to.equal("popover");
  });

  it("arrow div exists and exposes part='arrow'", async () => {
    const el = await getFixture();
    const arrow = el.shadowRoot.querySelector("#arrow");

    expect(arrow, "Expected an #arrow element inside the shadow root").to.exist;
    expect(arrow.getAttribute("part")).to.equal("arrow");
  });

  it("arrow remains the Popper arrow reference", async () => {
    const el = await getFixture();
    const arrow = el.shadowRoot.querySelector("#arrow");

    // Popper's default arrow modifier resolves '[data-popper-arrow]'. If this
    // hook is lost the arrow stops being positioned entirely.
    expect(arrow.hasAttribute("data-popper-arrow")).to.be.true;
  });

  it("trigger slot wrapper exposes part='trigger'", async () => {
    const el = await getFixture();
    const triggerWrapper = el.shadowRoot.querySelector(
      'slot[name="trigger"]',
    ).parentElement;

    expect(triggerWrapper.getAttribute("part")).to.equal("trigger");
  });

  it("outer CSS restyles the visible arrow through ::part(arrow)::before", async () => {
    // The documented contract: because no arrow rule uses !important, a
    // normal declaration in the outer page wins over the shadow tree's.
    const style = document.createElement("style");
    style.textContent = `
      auro-popover::part(arrow)::before {
        background-color: rgb(1, 66, 106);
      }
    `;
    document.head.appendChild(style);

    try {
      const el = await getFixture();
      const arrow = el.shadowRoot.querySelector("#arrow");

      el.dispatchEvent(new MouseEvent("mouseenter"));
      await el.updateComplete;

      expect(getComputedStyle(arrow, "::before").backgroundColor).to.equal(
        "rgb(1, 66, 106)",
      );
    } finally {
      style.remove();
    }
  });

  it("parts are preserved through a show and hide cycle", async () => {
    const el = await getFixture();

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    el.dispatchEvent(new MouseEvent("mouseleave"));
    await el.updateComplete;

    expect(
      el.shadowRoot.querySelector("#popover").getAttribute("part"),
    ).to.equal("popover");
    expect(el.shadowRoot.querySelector("#arrow").getAttribute("part")).to.equal(
      "arrow",
    );
    expect(
      el.shadowRoot
        .querySelector('slot[name="trigger"]')
        .parentElement.getAttribute("part"),
    ).to.equal("trigger");
  });
});

// ---------------------------------------------------------------------------
// Text color token
// ---------------------------------------------------------------------------
// --ds-auro-popover-text-color is documented as the text color of elements in
// the popover's content slot. A trigger keeps its own color, so don't widen the
// rule to the trigger slot. The token reaches content through a ::slotted() rule,
// and a pseudo-class placed after ::slotted() is invalid CSS, which makes the
// browser drop the whole rule. These tests fail if that happens again.

describe("auro-popover — text color token", () => {
  it("applies --ds-auro-popover-text-color to slotted content and leaves the trigger's own color alone", async () => {
    const container = await fixture(html`
      <div style="color: rgb(7, 8, 9);">
        <auro-popover style="--ds-auro-popover-text-color: rgb(1, 2, 3);">
          <p id="content">content</p>
          <span slot="trigger" id="trigger">trigger</span>
        </auro-popover>
      </div>
    `);

    expect(
      getComputedStyle(container.querySelector("#content")).color,
    ).to.equal("rgb(1, 2, 3)");
    // The trigger inherits from its page, not from the popover's token.
    expect(
      getComputedStyle(container.querySelector("#trigger")).color,
    ).to.equal("rgb(7, 8, 9)");
  });

  it("leaves slotted elements marked onDark or appearance=inverse alone", async () => {
    const el = await fixture(html`
      <auro-popover style="--ds-auro-popover-text-color: rgb(1, 2, 3);">
        <p id="on-dark" onDark style="color: rgb(9, 9, 9);">on dark</p>
        <p id="inverse" appearance="inverse" style="color: rgb(8, 8, 8);">inverse</p>
        <span slot="trigger">trigger</span>
      </auro-popover>
    `);

    // Inline color wins over the rule, so check the rule's own filter instead:
    // remove the inline color and confirm the token does not apply.
    const onDark = el.querySelector("#on-dark");
    const inverse = el.querySelector("#inverse");

    onDark.style.removeProperty("color");
    inverse.style.removeProperty("color");

    expect(getComputedStyle(onDark).color).to.not.equal("rgb(1, 2, 3)");
    expect(getComputedStyle(inverse).color).to.not.equal("rgb(1, 2, 3)");
  });
});

// ---------------------------------------------------------------------------
// Default appearance
// ---------------------------------------------------------------------------
// Exposing shadow parts must not change how the popover looks by default —
// the parts are opt-in styling hooks, not a restyle. These assertions stand
// in for screenshot-based visual regression coverage, which this repo has no
// harness for. They pin the arrow's default paint properties and its
// per-placement rotation, so a change to the arrow's default rendering fails
// here rather than shipping silently.

describe("auro-popover — default appearance", () => {
  const arrowBefore = (el) =>
    getComputedStyle(el.shadowRoot.querySelector("#arrow"), "::before");

  it("arrow default background matches the bubble, so no seam shows", async () => {
    const el = await getFixture();
    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    const bubbleBg = getComputedStyle(
      el.shadowRoot.querySelector("#popover"),
    ).backgroundColor;

    // Asserted as an invariant rather than a literal color: the arrow and the
    // bubble are painted separately, so any drift between them shows as a seam.
    expect(arrowBefore(el).backgroundColor).to.equal(bubbleBg);
  });

  it("arrow default size is unchanged", async () => {
    const el = await getFixture();
    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    const before = arrowBefore(el);
    expect(before.width).to.equal("12px");
    expect(before.height).to.equal("12px");
  });

  // Rotation follows the placement Popper actually resolved, not the one that
  // was requested — Popper's flip modifier may move the bubble to the opposite
  // side when there is no room. Deriving the expectation from
  // data-popper-placement keeps this independent of the fixture's position in
  // the viewport.
  const rotationOf = (el) => {
    const m = arrowBefore(el).transform.match(/matrix\(([^)]+)\)/);
    expect(m, `expected a rotation matrix, got ${arrowBefore(el).transform}`).to
      .exist;
    const [a, b] = m[1].split(",").map((n) => Number.parseFloat(n));
    return Math.round(Math.atan2(b, a) * (180 / Math.PI));
  };

  const EXPECTED_ROTATION = { top: 45, bottom: -135 };

  for (const requested of ["top", "bottom"]) {
    it(`arrow rotation matches the resolved placement (requested ${requested})`, async () => {
      const el = await fixture(html`
        <auro-popover placement="${requested}">
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      `);
      el.dispatchEvent(new MouseEvent("mouseenter"));
      await el.updateComplete;
      // Popper's initial update is debounced through a microtask, so
      // data-popper-placement may not be written yet when updateComplete
      // resolves. Await the update explicitly before reading it.
      await el.popper.popper.update();

      const resolved = el.shadowRoot
        .querySelector("#popover")
        .getAttribute("data-popper-placement");

      expect(
        Object.keys(EXPECTED_ROTATION),
        `unexpected resolved placement "${resolved}"`,
      ).to.include(resolved);
      expect(rotationOf(el)).to.equal(EXPECTED_ROTATION[resolved]);
    });
  }
});

// ---------------------------------------------------------------------------
// ARIA structure integrity
// ---------------------------------------------------------------------------
// Verifies that ARIA attributes remain correct through show and hide cycles.
// Ensures visibility state changes do not corrupt the aria-hidden contract
// or the aria-description value set on the trigger.

describe("auro-popover — ARIA structure integrity", () => {
  it("aria-description on trigger is correct after a show and hide cycle", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const trigger = el.querySelector("button");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    el.dispatchEvent(new MouseEvent("mouseleave"));

    expect(trigger.getAttribute("aria-description")).to.equal("tooltip text");
  });
});

// ---------------------------------------------------------------------------
// triggerUpdate
// ---------------------------------------------------------------------------
// Verifies the public triggerUpdate() method on the Popover instance
// recalculates position without error. Used by consumers when the trigger
// element moves in the DOM after the popover is already visible (e.g. a
// date picker where the popover follows the focused date cell).

describe("auro-popover — triggerUpdate", () => {
  it("updates popper position without error when popover is visible", async () => {
    const el = await getFixture();

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    expect(() => el.popper.triggerUpdate()).to.not.throw();
  });
});

// ---------------------------------------------------------------------------
// Top-layer promotion (native popover API)
// ---------------------------------------------------------------------------
// Verifies the bubble is promoted to the top layer when shown, so its
// containing block becomes the viewport and Popper's coordinates match
// the browser's positioning even inside transformed ancestors.

describe("auro-popover — top-layer promotion", () => {
  it('renders the bubble with popover="manual"', async () => {
    const el = await getFixture();
    const bubble = el.shadowRoot.querySelector("#popover");

    expect(bubble.getAttribute("popover")).to.equal("manual");
  });

  it("enters :popover-open when the trigger is hovered", async function () {
    if (!supportsPopoverAPI) {
      this.skip();
    }
    const el = await getFixture();
    const bubble = el.shadowRoot.querySelector("#popover");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    expect(bubble.matches(":popover-open")).to.equal(true);
  });

  it("leaves :popover-open when the trigger is unhovered", async function () {
    if (!supportsPopoverAPI) {
      this.skip();
    }
    const el = await getFixture();
    const bubble = el.shadowRoot.querySelector("#popover");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    el.dispatchEvent(new MouseEvent("mouseleave"));
    await el.updateComplete;

    expect(bubble.matches(":popover-open")).to.equal(false);
  });

  it("centers the bubble horizontally over the trigger inside a transformed ancestor", async () => {
    // Use a native button with an explicit width rather than <auro-button>:
    // auro-button is not a dependency of this repo, so it never upgrades in
    // the test environment and its bounding-rect would be an unstable inline
    // box, making the centering math flaky.
    const container = await fixture(html`
      <div style="transform: translateZ(0); padding: 200px; width: 800px;">
        <auro-popover>
          tooltip text
          <button slot="trigger" style="width: 120px;">trigger text</button>
        </auro-popover>
      </div>
    `);
    const el = container.querySelector("auro-popover");

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    await el.popper.popper.update();

    const trigger = el.querySelector('[slot="trigger"]');
    const bubble = el.shadowRoot.querySelector(".popover");

    const triggerRect = trigger.getBoundingClientRect();
    const bubbleRect = bubble.getBoundingClientRect();
    const triggerCenter = triggerRect.left + triggerRect.width / 2;
    const bubbleCenter = bubbleRect.left + bubbleRect.width / 2;

    expect(Math.abs(bubbleCenter - triggerCenter)).to.be.lessThan(2);
  });

  it("keeps two manual popovers open simultaneously", async function () {
    if (!supportsPopoverAPI) {
      this.skip();
    }
    // popover="manual" is deliberate: unlike popover="auto", opening a second
    // bubble must not light-dismiss the first. This locks in the multi-instance
    // behavior that predates top-layer promotion (both could be visible at once).
    const container = await fixture(html`
      <div>
        <auro-popover>
          first tooltip
          <button slot="trigger">first</button>
        </auro-popover>
        <auro-popover>
          second tooltip
          <button slot="trigger">second</button>
        </auro-popover>
      </div>
    `);
    const [first, second] = container.querySelectorAll("auro-popover");

    first.dispatchEvent(new MouseEvent("mouseenter"));
    await first.updateComplete;
    second.dispatchEvent(new MouseEvent("mouseenter"));
    await second.updateComplete;

    expectPopoverShown(first);
    expectPopoverShown(second);
    expect(
      first.shadowRoot.querySelector("#popover").matches(":popover-open"),
    ).to.equal(true);
    expect(
      second.shadowRoot.querySelector("#popover").matches(":popover-open"),
    ).to.equal(true);
  });
});

// ---------------------------------------------------------------------------
// handleMouseoverEvent
// ---------------------------------------------------------------------------
// Verifies the global body mouseover handler correctly hides the popover
// when the mouse moves outside the component while the popover is visible.

describe("auro-popover — handleMouseoverEvent", () => {
  it("hides popover when mouseover fires outside the component while visible", async () => {
    const el = await getFixture();

    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;
    expectPopoverShown(el);

    document.body.dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true, composed: true }),
    );

    expectPopoverHidden(el);
  });
});

// ---------------------------------------------------------------------------
// updated — boundary change
// ---------------------------------------------------------------------------
// Verifies the Lit updated() lifecycle correctly pushes boundary property
// changes to the Popper.js instance after first render. Without this, setting
// boundary after mount (e.g. inside a modal) would be silently ignored.

describe("auro-popover — boundary change after render", () => {
  it("updates popper boundaryElement when boundary property changes", async () => {
    const container = await fixture(html`
      <div>
        <div id="new-boundary"></div>
        <auro-popover>
          tooltip text
          <button slot="trigger">trigger text</button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");
    const newBoundary = container.querySelector("#new-boundary");

    popover.boundary = newBoundary;
    await elementUpdated(popover);

    expect(popover.popper.boundaryElement).to.equal(newBoundary);
  });

  it("resolves a selector string boundary to an Element", async () => {
    // Verifies setBoundary() is used rather than direct assignment — a raw
    // string assigned to boundaryElement would break Popper's preventOverflow
    // modifier, which expects an Element.
    const container = await fixture(html`
      <div>
        <div id="string-boundary"></div>
        <auro-popover>
          tooltip text
          <button slot="trigger">trigger text</button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");
    const expectedElement = container.querySelector("#string-boundary");

    popover.boundary = "#string-boundary";
    await elementUpdated(popover);

    expect(popover.popper.boundaryElement).to.equal(expectedElement);
  });
});

// ---------------------------------------------------------------------------
// Visibility — mouse
// ---------------------------------------------------------------------------
// Verifies the core hover interaction: popover shows on mouseenter and
// hides on mouseleave.

describe("auro-popover — visibility via mouse", () => {
  it("shows hidden content on hover", async () => {
    const el = await getFixture();

    expectPopoverHidden(el);
    el.dispatchEvent(new MouseEvent("mouseenter"));
    expect(el.textContent).to.include("tooltip");
    expectPopoverShown(el);
  });

  it("hides popover content on hover off", async () => {
    const el = await getFixture();

    expectPopoverHidden(el);
    el.dispatchEvent(new MouseEvent("mouseenter"));
    expectPopoverShown(el);
    el.dispatchEvent(new MouseEvent("mouseleave"));
    expectPopoverHidden(el);
  });
});

// ---------------------------------------------------------------------------
// Visibility — keyboard
// ---------------------------------------------------------------------------
// Verifies keyboard interaction: popover shows on focus, hides on Escape
// and Tab, and toggles on Space and Enter. Key values match the browser
// spec (capital first letter) to catch environment-specific regressions.

describe("auro-popover — visibility via keyboard", () => {
  it("toggles hidden content on focus and space key", async () => {
    const el = await getFixture();

    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expectPopoverShown(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expectPopoverShown(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expectPopoverShown(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
    expectPopoverHidden(el);
  });

  it("toggles hidden content on focus and enter key", async () => {
    const el = await getFixture();

    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expectPopoverShown(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expectPopoverShown(el);
  });
});

// ---------------------------------------------------------------------------
// Visibility — touch
// ---------------------------------------------------------------------------
// Verifies the touchstart handler toggles the popover on mobile devices
// where hover and focus events are not the primary interaction model.

describe("auro-popover — visibility via touch", () => {
  it("toggles popover content on touch", async () => {
    const el = await getFixture();

    expectPopoverHidden(el);
    el.dispatchEvent(new Event("touchstart"));
    expectPopoverShown(el);
    el.dispatchEvent(new Event("touchstart"));
    expectPopoverHidden(el);
  });
});

// ---------------------------------------------------------------------------
// Disabled behavior
// ---------------------------------------------------------------------------
// Verifies the popover does not show when the disabled attribute is set,
// regardless of interaction method (hover, focus, keyboard toggle).

describe("auro-popover — disabled behavior", () => {
  it("does not show popover on hover when disabled", async () => {
    const el = await fixture(html`
      <auro-popover disabled>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);

    expectPopoverHidden(el);
    el.dispatchEvent(new MouseEvent("mouseenter"));
    expectPopoverHidden(el);
  });

  it("does not show popover on focus when disabled", async () => {
    const el = await fixture(html`
      <auro-popover disabled>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);

    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expectPopoverHidden(el);
  });

  it("does not show popover on Space/Enter when disabled", async () => {
    const el = await fixture(html`
      <auro-popover disabled>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);

    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expectPopoverHidden(el);
    el.trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expectPopoverHidden(el);
  });
});

// ---------------------------------------------------------------------------
// Focus within shadow DOM trigger
// ---------------------------------------------------------------------------
// Verifies the popover stays visible when focus moves between elements
// inside a custom element trigger's shadow DOM, since Node.contains()
// does not cross shadow boundaries.

describe("auro-popover — focus within shadow DOM trigger", () => {
  it("keeps popover visible when focus moves within trigger shadow DOM", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <div slot="trigger"><mock-focusable></mock-focusable></div>
      </auro-popover>
    `);
    const customChild = el.querySelector("mock-focusable");
    const shadowButton = customChild.shadowRoot.querySelector("button");

    // Show via focusin from shadow DOM button.
    shadowButton.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    expectPopoverShown(el);

    // Simulate focus moving from one shadow element to another within the trigger.
    // relatedTarget is the shadow button — still inside the trigger's subtree.
    el.trigger.dispatchEvent(
      new FocusEvent("focusout", {
        bubbles: true,
        composed: true,
        relatedTarget: shadowButton,
      }),
    );
    expectPopoverShown(el);
  });
});

// ---------------------------------------------------------------------------
// Focus moving from trigger into popover content
// ---------------------------------------------------------------------------
// Verifies the popover stays visible when focus moves from the trigger
// into interactive content inside the popover (e.g. a link).

describe("auro-popover — focus into popover content", () => {
  it("keeps popover visible when focus moves from trigger to a link inside the popover", async () => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text <a href="#">learn more</a>
        <button slot="trigger">trigger text</button>
      </auro-popover>
    `);
    const trigger = el.querySelector("button");
    const link = el.querySelector("a");

    // Show via focusin on trigger.
    trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    expectPopoverShown(el);

    // Simulate focus leaving the trigger and landing on the popover link.
    trigger.dispatchEvent(
      new FocusEvent("focusout", {
        bubbles: true,
        relatedTarget: link,
      }),
    );
    expectPopoverShown(el);
  });
});

// ---------------------------------------------------------------------------
// Event listener cleanup
// ---------------------------------------------------------------------------
// Verifies all event listeners are properly removed in disconnectedCallback()
// to prevent memory leaks. When auro-popover is removed from the DOM while
// its trigger remains (e.g. the for= pattern), unremoved listeners would keep
// a closure reference to the dead instance alive and could fire against it.
// Also verifies the Popper.js instance is destroyed on disconnect to release
// its internal DOM references.

describe("auro-popover — event listener cleanup", () => {
  it("does not show popover on mouseenter after disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");

    container.removeChild(popover);

    // mouseenter on the disconnected host should not show the popover
    popover.dispatchEvent(new MouseEvent("mouseenter"));

    expectPopoverHidden(popover);
  });

  it("does not show popover on trigger focus after disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");
    const trigger = container.querySelector("auro-button");

    container.removeChild(popover);

    // focus on the trigger should not show the popover after disconnect
    trigger.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));

    expectPopoverHidden(popover);
  });

  it("removes body mouseover listener when disconnected while visible", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");

    popover.dispatchEvent(new MouseEvent("mouseenter"));
    expectPopoverShown(popover);

    container.removeChild(popover);

    // Ensure disconnect state prevents body mouseover interactions
    // and does not break when global events continue firing
    expect(popover._onBodyMouseover).to.not.be.null;
    expect(popover.isPopoverVisible).to.be.true;
    const wasPopoverVisible = popover.isPopoverVisible;
    const hadDataShow = popover.hasAttribute("data-show");
    // Fire a body mouseover — should not throw against a disconnected instance
    expect(() => {
      document.body.dispatchEvent(
        new MouseEvent("mouseover", { bubbles: true, composed: true }),
      );
    }).to.not.throw();

    expect(popover.isPopoverVisible).to.equal(wasPopoverVisible);
    expect(popover.hasAttribute("data-show")).to.equal(hadDataShow);
  });

  it("destroys Popper.js instance on disconnect", async () => {
    const container = await fixture(html`
      <div>
        <auro-popover>
          tooltip text
          <auro-button slot="trigger">trigger text</auro-button>
        </auro-popover>
      </div>
    `);
    const popover = container.querySelector("auro-popover");

    // Show the popover to create the Popper.js instance
    popover.dispatchEvent(new MouseEvent("mouseenter"));
    await popover.updateComplete;

    container.removeChild(popover);

    expect(popover.popper.popper).to.be.null;
  });
});

// ---------------------------------------------------------------------------
// The addSpace/removeSpace properties reflect to all-lowercase attributes, and
// style.scss selects on those lowercase names. Nothing else in the suite ties
// the two together, so a typo on either side would break spacing silently.
// These assert the round trip: set the property, get the margin.
// ---------------------------------------------------------------------------

describe("auro-popover — spacing attributes", () => {
  const bubbleMargin = async (configure) => {
    const el = await fixture(html`
      <auro-popover>
        tooltip text
        <auro-button slot="trigger">trigger text</auro-button>
      </auro-popover>
    `);
    if (configure) {
      configure(el);
    }
    el.dispatchEvent(new MouseEvent("mouseenter"));
    await el.updateComplete;

    const bubble = el.shadowRoot.querySelector(".popover");
    return {
      el,
      marginTop: getComputedStyle(bubble).marginTop,
      marginBottom: getComputedStyle(bubble).marginBottom,
    };
  };

  it("addSpace reflects to the lowercase addspace attribute", async () => {
    const { el } = await bubbleMargin((popover) => {
      popover.addSpace = true;
    });

    expect(el.hasAttribute("addspace")).to.be.true;
  });

  it("removeSpace reflects to the lowercase removespace attribute", async () => {
    const { el } = await bubbleMargin((popover) => {
      popover.removeSpace = true;
    });

    expect(el.hasAttribute("removespace")).to.be.true;
  });

  it("addSpace increases the bubble's vertical margin", async () => {
    const base = await bubbleMargin();
    const spaced = await bubbleMargin((popover) => {
      popover.addSpace = true;
    });

    expect(spaced.marginTop).to.not.equal(base.marginTop);
    expect(Number.parseFloat(spaced.marginTop)).to.be.greaterThan(
      Number.parseFloat(base.marginTop),
    );
    expect(spaced.marginBottom).to.equal(spaced.marginTop);
  });

  it("removeSpace pulls the bubble in with a negative margin", async () => {
    const { marginTop, marginBottom } = await bubbleMargin((popover) => {
      popover.removeSpace = true;
    });

    expect(Number.parseFloat(marginTop)).to.be.lessThan(0);
    expect(marginBottom).to.equal(marginTop);
  });
});
