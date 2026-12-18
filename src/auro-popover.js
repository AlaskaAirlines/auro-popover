// Copyright (c) 2025 Alaska Airlines. All right reserved. Licensed under the Apache-2.0 license
// See LICENSE in the project root for license information.

// ---------------------------------------------------------------------

import AuroLibraryRuntimeUtils from "@aurodesignsystem/auro-library/scripts/utils/runtimeUtils.mjs";
import { css, html, LitElement } from "lit";
import Popover from "./popover.js";

import colorCss from "./styles/color.scss";
import styleCss from "./styles/style.scss";
import tokensCss from "./styles/tokens.scss";

/**
 * Shows short supporting content next to a trigger when someone hovers over, focuses, or taps it.
 *
 * **Key capabilities**
 *
 * - **Keyboard and screen reader support**: The component makes a trigger that can't take focus reachable with the keyboard, and screen readers announce the popover text as the trigger's description.
 * - **Placement**: The popover appears above the trigger by default, or below it with `placement="bottom"`.
 * - **Turn off**: The `disabled` attribute stops the popover from showing.
 * - **Restyling**: The `popover`, `arrow`, and `trigger` CSS parts let you restyle the bubble, its arrow, and the trigger wrapper.
 *
 * **Example:**
 * ```html
 * <auro-popover>
 *   Top popover content!
 *   <auro-button slot="trigger">Popover test</auro-button>
 * </auro-popover>
 * ```
 *
 * @summary A hover and focus popover that attaches to any trigger, with keyboard and screen reader support.
 * @customElement auro-popover
 *
 * @slot - The content shown in the popover. Screen readers announce its text as the trigger's description, so use plain text. {@category ui}
 * @slot trigger - The element that shows the popover when someone hovers over, focuses, or taps it, such as an `auro-button` or an `<abbr>`. {@category ui}
 *
 * @csspart popover - The popover bubble that holds the content.
 * @csspart arrow - The arrow that points from the popover to its trigger. Its visible shape is the `::before` pseudo-element, where color, shadow, and size are set. The component sets the arrow's position.
 * @csspart trigger - The wrapper around the `trigger` slot, useful for correcting alignment between the trigger and the popover. Empty when the trigger is outside the component and set with the `for` attribute.
 *
 * @cssprop --ds-auro-popover-boxshadow-color - Shadow around the popover bubble. The default is a full `box-shadow` value (offsets, blur, and color), not a color alone.
 * @cssprop --ds-auro-popover-container-color - Background color of the popover.
 * @cssprop --ds-auro-popover-text-color - Text color of elements placed in the popover, such as a `<p>` or `<span>`. Plain text that isn't wrapped in an element doesn't currently use it, and elements in the `trigger` slot don't use it. Elements marked `onDark` or `appearance="inverse"` keep their own color.
 */
export class AuroPopover extends LitElement {
  constructor() {
    super();

    this.placement = "top";
    this.isPopoverVisible = false;

    // Stable event-listener references used across the component lifecycle.
    this._onTouchStart = null;
    this._onTriggerMouseEnter = null;
    this._onTriggerMouseLeave = null;
    this._onTriggerFocus = null;
    this._onTriggerBlur = null;
    this._onTriggerKeydown = null;
    this._onHidePopover = null;
    this._onBodyMouseover = null;
    this._onSlotChange = null;
    this._addedTabIndex = false;
  }

  /**
   * Creates the runtime utilities instance used by the component.
   * @private
   * @returns {void}
   */
  _initializeDefaults() {
    this.runtimeUtils = new AuroLibraryRuntimeUtils();
  }

  // function to define props used within the scope of this component
  static get properties() {
    return {
      /**
       * Adds more space between the popover and its trigger. When `removeSpace` is also set, `addSpace` takes effect.
       * @category ui
       */
      addSpace: {
        type: Boolean,
        reflect: true,
        attribute: "addspace",
      },

      /**
       * Sets the element that keeps the popover from overflowing, such as a selector string or an HTML element.
       * @type {string | object}
       * @category behavior
       */
      boundary: { type: String },

      /**
       * Turns the popover off. A disabled popover doesn't show on hover, focus, touch, or keyboard activation.
       * @category ui
       */
      disabled: {
        type: Boolean,
        reflect: true,
      },

      /**
       * Sets the ID of the trigger element, for when the trigger can't use the `trigger` slot. In most cases, set `slot="trigger"` on the element instead.
       * @category behavior
       */
      for: {
        type: String,
        reflect: true,
      },

      /**
       * Sets the popover's position: above the trigger with `top` (the default), or below it with `bottom`. The popover flips to the opposite side when there isn't room. Changing this after the first render does not currently move the popover.
       * @type {'top' | 'bottom'}
       * @default 'top'
       * @category ui
       */
      placement: { type: String },

      /**
       * Reduces the space between the popover and its trigger, so the popover sits closer to it. Has no effect when `addSpace` is also set.
       * @category ui
       */
      removeSpace: {
        type: Boolean,
        reflect: true,
        attribute: "removespace",
      },

      /**
       * Whether the popover is currently visible. Reflected as the `data-show`
       * attribute so host-level CSS selectors, such as `:host([data-show])`, work.
       * Also drives `aria-hidden` on the popover div in the template.
       * @private
       */
      isPopoverVisible: {
        type: Boolean,
        reflect: true,
        attribute: "data-show",
        converter: {
          fromAttribute: (value) => value !== null,
          toAttribute: (value) => (value ? "true" : null),
        },
      },
    };
  }

  static get styles() {
    return [css`${styleCss}`, css`${colorCss}`, css`${tokensCss}`];
  }

  /**
   * Registers the element with the browser under a tag name.
   * @param {string} [name="auro-popover"] - The tag name to register the element under.
   *
   * @example
   * AuroPopover.register("custom-popover"); // Registers the element as `<custom-popover>`.
   */
  static register(name = "auro-popover") {
    AuroLibraryRuntimeUtils.prototype.registerComponent(name, AuroPopover);
  }

  connectedCallback() {
    super.connectedCallback();

    // Prevent screen readers from announcing the custom element host as "group".
    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "none");
    }

    this._initializeDefaults();

    // adds toggle function to root element based on touch
    if (!this._onTouchStart) {
      this._onTouchStart = () => {
        this.toggle();
      };
    }
    this.addEventListener("touchstart", this._onTouchStart);
  }

  disconnectedCallback() {
    // NOTE: Teardown is one-way. This component does not currently support
    // reinitialization after being removed from the DOM.

    super.disconnectedCallback();
    this.removeEventListener("touchstart", this._onTouchStart);

    // Stop re-running the accessibility setup before cleaning up its output.
    // Clearing the reference also stops a pending whenDefined() callback from
    // re-arming it if the popover is moved and reconnected.
    this._a11yObserver?.disconnect();
    this._a11yObserver = null;

    if (this.trigger) {
      // Remove listeners attached to the trigger element.
      if (this._onTriggerMouseEnter) {
        this._eventTarget.removeEventListener(
          "mouseenter",
          this._onTriggerMouseEnter,
        );
      }
      if (this._onTriggerMouseLeave) {
        this._eventTarget.removeEventListener(
          "mouseleave",
          this._onTriggerMouseLeave,
        );
      }
      if (this._onTriggerFocus) {
        this.trigger.removeEventListener("focusin", this._onTriggerFocus);
      }
      if (this._onTriggerBlur) {
        this.trigger.removeEventListener("focusout", this._onTriggerBlur);
      }
      if (this._onTriggerKeydown) {
        this.trigger.removeEventListener("keydown", this._onTriggerKeydown);
      }

      // Clean up aria-description and its sync listener set in firstUpdated.
      // Prevents stale descriptions if the trigger is reused after disconnect.
      if (this._onSlotChange) {
        this.shadowRoot
          ?.querySelector("slot:not([name])")
          ?.removeEventListener("slotchange", this._onSlotChange);
      }
      // Remove aria-description from every element that received it in
      // firstUpdated (focusable descendants or the trigger itself).
      for (const target of this._ariaDescriptionTargets || [this.trigger]) {
        target.removeAttribute("aria-description");
      }

      // Remove tabindex only if the component added it and the current value
      // still matches the value managed by the component. This avoids removing
      // an author-updated tabindex that was set after connection.
      if (
        this._addedTabIndex &&
        this.trigger.getAttribute("tabindex") === "0"
      ) {
        this.trigger.removeAttribute("tabindex");
      }
    }

    if (this._onHidePopover) {
      this.removeEventListener("hidePopover", this._onHidePopover);
    }

    // Remove the global mouseover handler if the popover was visible when disconnected.
    if (this._onBodyMouseover) {
      document.body.removeEventListener("mouseover", this._onBodyMouseover);
    }

    // Destroy the Popper.js instance to release its internal references.
    if (
      this.popper?.popper &&
      typeof this.popper.popper.destroy === "function"
    ) {
      this.popper.popper.destroy();
      this.popper.popper = null;
    }
  }

  firstUpdated() {
    /**
     * NOTE: This component is not currently designed for reinitialization.
     * All setup in firstUpdated() is assumed to run once per instance lifecycle.
     * If the element is removed and later reattached, event bindings,
     * Popper setup, and accessibility wiring are NOT restored automatically.
     */

    // Add the tag name as an attribute if it is different than the component name
    this.runtimeUtils.handleComponentTagRename(this, "auro-popover");

    if (this.for) {
      this.trigger =
        document.querySelector(`#${this.for}`) ||
        this.getRootNode().querySelector(`#${this.for}`);
    }

    if (!this.trigger) {
      [this.trigger] = this.shadowRoot
        .querySelector('slot[name="trigger"]')
        .assignedElements();
    }

    // Guard: if neither the for attribute nor the trigger slot resolved an element,
    // there is nothing to attach to — exit cleanly rather than throwing on property access.
    if (!this.trigger) {
      return;
    }

    // If the trigger is not keyboard accessible, make it focusable automatically.
    // Set up aria-description so screen readers announce popover content on focus.
    // The setup re-runs whenever the trigger or its shadow DOM changes, so a trigger
    // that renders after this point, such as auro-button, is picked up.
    this._setupAccessibility();

    // Set up Popper instance, event listeners, and keyboard/mouse handlers.
    this._setupEventListeners();

    // If the component was initialized with data-show / isPopoverVisible
    // already true, the updated() lifecycle won't fire for that property
    // because it didn't change during this cycle. Sync Popper state now.
    if (this.isPopoverVisible && this.popper) {
      if (this.disabled) {
        this.isPopoverVisible = false;
      } else {
        this.popper.show();
        document.body.addEventListener("mouseover", this._onBodyMouseover);
      }
    }
  }

  /**
   * Initializes the Popper instance and attaches all event listeners
   * for mouse, keyboard, and focus interactions on the trigger.
   * @private
   * @returns {void}
   */
  _setupEventListeners() {
    this.auroPopover = this.shadowRoot.querySelector("#popover");
    this.popper = new Popover(
      this.trigger,
      this.auroPopover,
      this.placement,
      this.boundary,
    );

    this._onBodyMouseover = (evt) => this.handleMouseoverEvent(evt);
    this._onTriggerMouseEnter = () => {
      this.toggleShow();
    };
    this._onTriggerMouseLeave = () => {
      this.toggleHide();
    };
    this._onTriggerFocus = () => {
      this.toggleShow();
    };
    this._onTriggerBlur = (event) => {
      // Only hide if focus leaves the trigger and popover entirely, not
      // when moving between focusable children within the trigger or into
      // interactive content inside the popover.
      // Node.contains() does not cross shadow boundaries, so we walk
      // up through shadow hosts to detect targets inside a descendant
      // custom element's shadow root.
      let target = event.relatedTarget;
      let inside = false;

      while (target) {
        if (this.trigger.contains(target) || this.contains(target)) {
          inside = true;
          break;
        }
        const root = target.getRootNode();
        target = root instanceof ShadowRoot ? root.host : null;
      }

      if (!inside) {
        this.toggleHide();
      }
    };
    this._onTriggerKeydown = (event) => {
      const key = event.key.toLowerCase();

      if (this.isPopoverVisible) {
        if (key === "tab" || key === "escape") {
          this.toggleHide();
        }
      }

      if (key === " " || key === "enter") {
        // Only toggle from the trigger element itself, not from interactive
        // descendants inside a wrapper trigger. focusin/focusout bubble, so
        // keydown events from children (e.g. a link inside <div slot="trigger">)
        // also arrive here; letting them through would interfere with the
        // descendant's native activation (Enter on a link, Space on a button).
        if (event.target !== this.trigger && !this._addedTabIndex) {
          return;
        }

        // Prevent page scroll for Space only on non-native triggers.
        // Native elements (button, a) handle their own Space/Enter semantics.
        if (key === " " && this._addedTabIndex) {
          event.preventDefault();
        }
        this.toggle();
      }
    };
    this._onHidePopover = () => {
      this.toggleHide();
    };

    // mouseenter/mouseleave attach to the host when the trigger is a direct
    // child of auro-popover (slotted), otherwise they attach to the trigger itself.
    this._eventTarget =
      this.trigger.parentElement.localName === this.localName
        ? this
        : this.trigger;

    this._eventTarget.addEventListener("mouseenter", this._onTriggerMouseEnter);
    this._eventTarget.addEventListener("mouseleave", this._onTriggerMouseLeave);

    // if user tabs off of trigger, then hide the popover.
    this.trigger.addEventListener("keydown", this._onTriggerKeydown);

    // handle gain/loss of focus — use focusin/focusout so events bubble
    // from focusable descendants inside wrapper triggers (e.g. <div><a>).
    this.trigger.addEventListener("focusin", this._onTriggerFocus);
    this.trigger.addEventListener("focusout", this._onTriggerBlur);

    // e.g. for a closePopover button in the popover
    this.addEventListener("hidePopover", this._onHidePopover);
  }

  /**
   * Applies the accessibility setup to the trigger and keeps it current.
   *
   * A `MutationObserver` watches the trigger's light DOM and the open shadow roots of
   * the trigger and its hyphenated custom element descendants, and re-runs the setup
   * when nodes are added or removed, or when a `disabled`, `hidden`, `inert`, or `href`
   * attribute changes. This covers a trigger that renders after the popover, such as
   * an `auro-button` parsed in the same pass, and content or state that changes later.
   * For a custom element that isn't defined yet, the setup re-runs once
   * `customElements.whenDefined()` resolves. The observer doesn't watch `tabindex`,
   * because the component writes `tabindex` itself, and a trigger that rewrites its
   * inner button's `tabindex` in response would loop.
   * @private
   * @returns {void}
   */
  _setupAccessibility() {
    const slot = this.shadowRoot.querySelector("slot:not([name])");

    // Keep aria-description in sync if slot content changes after first render.
    this._onSlotChange = () => {
      const text = this._getSlotText();

      for (const target of this._ariaDescriptionTargets) {
        target?.setAttribute("aria-description", text);
      }
    };
    slot.addEventListener("slotchange", this._onSlotChange);

    // _updateAccessibility() only writes tabindex and aria-description, and the
    // observer doesn't watch either, so its writes do not retrigger it.
    this._a11yObserver = new MutationObserver(() => {
      this._updateAccessibility();
      this._observeTrigger();
    });

    this._updateAccessibility();
    this._observeTrigger();
  }

  /**
   * Observes the trigger's light DOM and the open shadow root of each hyphenated
   * custom element in it, including the trigger itself. Shadow roots nested inside
   * those shadow roots aren't observed. Calling `observe()` again on a node already
   * being observed is harmless.
   *
   * A custom element that isn't defined yet has no shadow root to observe, and its
   * upgrade and first render aren't mutations the observer can see. The setup
   * re-runs once the element is defined.
   * @private
   * @returns {void}
   */
  _observeTrigger() {
    // Not tabindex: see _setupAccessibility(). The subtree option covers every
    // light DOM descendant, so only the shadow roots need their own registration.
    const options = {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "hidden", "inert", "href"],
    };

    this._a11yObserver.observe(this.trigger, options);
    this._pendingDefinitions ??= new Set();

    for (const node of [this.trigger, ...this.trigger.querySelectorAll("*")]) {
      if (!node.localName.includes("-")) continue;

      if (node.shadowRoot) {
        this._a11yObserver.observe(node.shadowRoot, options);
      } else if (
        !customElements.get(node.localName) &&
        !this._pendingDefinitions.has(node.localName)
      ) {
        this._awaitDefinition(node.localName);
      }
    }
  }

  /**
   * Re-runs the accessibility setup once a custom element name is defined.
   * The callback holds only a weak reference to the popover, so an element that is
   * never defined doesn't keep a removed popover in memory.
   * @private
   * @param {string} name - The tag name of the element that isn't defined yet.
   * @returns {void}
   */
  _awaitDefinition(name) {
    const popover = new WeakRef(this);

    this._pendingDefinitions.add(name);
    customElements
      .whenDefined(name)
      .then(() => {
        const self = popover.deref();

        self?._pendingDefinitions.delete(name);

        // The popover may have been removed while waiting.
        if (self?.isConnected && self._a11yObserver) {
          self._updateAccessibility();
          self._observeTrigger();
        }
      })
      // Reserved names, such as `annotation-xml`, never become defined and reject.
      .catch(() => {});
  }

  /**
   * Gets the popover's slotted text as a single trimmed string.
   * @private
   * @returns {string} The slotted text, with whitespace collapsed.
   */
  _getSlotText() {
    return this.shadowRoot
      .querySelector("slot:not([name])")
      .assignedNodes({ flatten: true })
      .map((n) => n.textContent ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Adds `tabindex` to a trigger that isn't keyboard accessible, and sets
   * `aria-description` on each element that receives focus.
   * Safe to run repeatedly: it removes what it added earlier if the trigger has
   * since gained focusable content, and moves `aria-description` to the new targets.
   *
   * Auto-tabindex: ensures non-focusable triggers are keyboard accessible.
   * Covers native elements, such as `<abbr>` and `<span>`, and custom elements whose
   * shadow DOM contains no focusable descendant, such as `auro-icon`.
   *
   * The component skips elements that are already accessible via the tab order:
   * - Natively focusable elements (`tabIndex >= 0`): `<button>`, `<a href>`, `<input>`, and so on.
   * - Custom elements whose shadow DOM contains a focusable descendant (for example, `auro-button`
   *   has an inner `<button>`): adding `tabindex` to the host would create a double tab stop.
   * - Elements where the author has explicitly set `tabindex`: the component keeps the author's value.
   *
   * On the first run, the component briefly gives `tabindex="0"` to a trigger that
   * hasn't rendered yet, or whose custom element isn't defined yet. The setup re-runs
   * once its shadow DOM appears or the element is defined. If the trigger then has a focusable control,
   * the component removes the `tabindex` it added. Otherwise, such as for `auro-icon`,
   * the `tabindex` stays.
   *
   * Known limitation: custom elements with a closed shadow root (`mode: 'closed'`) can't
   * be inspected, because `shadowRoot` returns `null`. If such an element has an internal focusable
   * descendant and a host `tabIndex` of `-1`, the component adds `tabindex="0"`, potentially
   * creating a double tab stop. Setting `delegatesFocus` doesn't prevent this, because
   * the host's `tabIndex` is still `-1`.
   *
   * `aria-description` (ARIA 1.3): embeds the popover content string directly on
   * each element that receives focus, so screen readers announce it on focus. For a
   * trigger that is focusable itself, that is the trigger. For a wrapper trigger, or a
   * custom element trigger whose shadow DOM holds the focusable control, such as the
   * inner `<button>` of `auro-button`, it is every focusable element inside the
   * trigger. Preferred over `aria-describedby` (cross-shadow ID lookup fails) and `aria-live` (`display:none`
   * removes the region from the accessibility tree).
   *
   * @private
   * @returns {void}
   */
  _updateAccessibility() {
    // A tabindex this component added earlier is not native focusability.
    const ownTabIndex =
      this._addedTabIndex && this.trigger.getAttribute("tabindex") === "0";
    const isNativelyFocusable = this.trigger.tabIndex >= 0 && !ownTabIndex;
    const focusableSelector =
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex^="-"]), [contenteditable]:not([contenteditable="false"]), summary, iframe, audio[controls], video[controls]';

    // CSS selectors alone can match elements removed from the tab order
    // (e.g. <button tabindex="-1">) or hidden/inert descendants. Verify
    // actual keyboard reachability before treating a match as focusable.
    // The walk goes up through shadow hosts and stops at the trigger. A hidden
    // or inert container outside the trigger, such as a closed tab panel or a
    // modal's inert page, doesn't change whether the trigger has its own
    // focusable control, and the observer can't see those containers change,
    // so checking them would leave a stale result.
    const isReachable = (el) => {
      if (el.tabIndex < 0) return false;
      let node = el;
      while (node) {
        if (node.matches("[hidden], [inert]")) return false;
        if (node === this.trigger) break;
        const parent = node.parentNode;
        node = parent instanceof ShadowRoot ? parent.host : node.parentElement;
      }
      return true;
    };

    // Check light DOM children for focusable elements.
    let hasInternalFocus = [
      ...this.trigger.querySelectorAll(focusableSelector),
    ].some(isReachable);

    // Also check light DOM custom element descendants whose shadow DOM
    // contains focusable content. querySelector cannot reach into shadow
    // roots, so custom elements like auro-button inside a wrapper trigger
    // would otherwise be missed (e.g. <div><auro-button></auro-button></div>).
    if (!hasInternalFocus) {
      const descendants = this.trigger.querySelectorAll("*");

      for (const child of descendants) {
        if (
          child.localName.includes("-") &&
          (child.tabIndex >= 0 ||
            (child.shadowRoot &&
              [...child.shadowRoot.querySelectorAll(focusableSelector)].some(
                isReachable,
              )))
        ) {
          hasInternalFocus = true;
          break;
        }
      }
    }

    // For custom elements used directly as the trigger (not wrapped),
    // also check the trigger's own shadow DOM for focusable descendants.
    // If the shadow root is inaccessible (closed mode), we cannot inspect it,
    // so the element receives tabindex if it is not otherwise focusable. If it
    // has no shadow root yet because it hasn't rendered or been defined, the
    // observer re-runs this method once it does. See the limitation above.
    if (
      !hasInternalFocus &&
      this.trigger.localName.includes("-") &&
      this.trigger.shadowRoot
    ) {
      hasInternalFocus = [
        ...this.trigger.shadowRoot.querySelectorAll(focusableSelector),
      ].some(isReachable);
    }

    const needsTabIndex =
      !isNativelyFocusable &&
      !hasInternalFocus &&
      (ownTabIndex || !this.trigger.hasAttribute("tabindex"));

    if (needsTabIndex && !ownTabIndex) {
      this.trigger.setAttribute("tabindex", "0");
      this._addedTabIndex = true;
    } else if (!needsTabIndex && ownTabIndex) {
      // The trigger gained focusable content since tabindex was added.
      this.trigger.removeAttribute("tabindex");
      this._addedTabIndex = false;
    }

    // Set up aria-description on the appropriate focusable element(s).
    // NOTE: aria-description is defined in the ARIA 1.3 spec. It is well-supported
    // in modern browsers and screen readers (Chrome 92+, Firefox 92+, Safari 15.4+)
    // but may be unfamiliar — do not replace with aria-describedby.
    const previousTargets = this._ariaDescriptionTargets ?? [];

    // Determine which elements should receive aria-description.
    // When the trigger is a non-focusable wrapper around focusable content
    // (e.g. <div><a href="#">link</a></div>), the description must go on
    // every element that can actually receive focus so screen readers announce it.
    this._ariaDescriptionTargets = [];

    if (!isNativelyFocusable && hasInternalFocus) {
      // Gather all keyboard-reachable light DOM descendants.
      const nativeMatches = [
        ...this.trigger.querySelectorAll(focusableSelector),
      ].filter(isReachable);

      this._ariaDescriptionTargets.push(...nativeMatches);

      // Check custom element descendants whose shadow DOM is focusable.
      const allDescendants = this.trigger.querySelectorAll("*");

      for (const child of allDescendants) {
        if (!child.localName.includes("-")) continue;
        // Skip if already matched by the native selector (e.g. has tabindex attribute).
        if (nativeMatches.includes(child)) continue;

        if (child.tabIndex >= 0) {
          // Host is keyboard-reachable, usually because of an explicit tabindex.
          this._ariaDescriptionTargets.push(child);
        } else if (child.shadowRoot) {
          // Host is not keyboard-reachable; focus goes to internal elements.
          // Set description directly on the shadow DOM focusable controls.
          const shadowFocusable = [
            ...child.shadowRoot.querySelectorAll(focusableSelector),
          ].filter(isReachable);

          for (const el of shadowFocusable) {
            this._ariaDescriptionTargets.push(el);
          }
        }
      }

      if (this._ariaDescriptionTargets.length === 0) {
        // The trigger itself is a custom element with focusable shadow content
        // (e.g. mock-focusable, auro-button used directly as trigger).
        // Light DOM searches found nothing; add the shadow focusable controls
        // so the description is announced when focus lands inside the shadow root.
        if (this.trigger.localName.includes("-") && this.trigger.shadowRoot) {
          const shadowFocusable = [
            ...this.trigger.shadowRoot.querySelectorAll(focusableSelector),
          ].filter(isReachable);

          this._ariaDescriptionTargets.push(...shadowFocusable);
        }

        // Final fallback: if no focusable targets were discovered, put the
        // description on the trigger host itself.
        if (this._ariaDescriptionTargets.length === 0) {
          this._ariaDescriptionTargets.push(this.trigger);
        }
      }
    } else {
      this._ariaDescriptionTargets.push(this.trigger);
    }

    // Drop the description from elements that are no longer targets, such as the
    // host once the trigger's inner button has rendered.
    for (const previous of previousTargets) {
      if (!this._ariaDescriptionTargets.includes(previous)) {
        previous.removeAttribute("aria-description");
      }
    }

    const description = this._getSlotText();

    for (const target of this._ariaDescriptionTargets) {
      target.setAttribute("aria-description", description);
    }
  }

  /**
   * Toggles the display of the popover content.
   * @private
   * @returns {void}
   */
  toggle() {
    if (!this.popper) {
      return;
    }
    if (this.isPopoverVisible) {
      this.toggleHide();
    } else {
      this.toggleShow();
    }
  }

  /**
   * Hides the popover.
   * @private
   * @returns {void}
   */
  toggleHide() {
    this.isPopoverVisible = false;
  }

  /**
   * Shows the popover.
   * @private
   * @returns {void}
   */
  toggleShow() {
    if (!this.popper || this.disabled) {
      return;
    }
    this.isPopoverVisible = true;
  }

  /**
   * Called when the pointer moves over the page while the popover is open. Hides the
   * popover when the pointer is over anything outside this component. A trigger located
   * elsewhere on the page and set with `for` counts as outside.
   * @private
   * @param {Event} evt - The `mouseover` event from the page body.
   * @returns {void}
   */
  handleMouseoverEvent(evt) {
    if (this.isPopoverVisible && !evt.composedPath().includes(this)) {
      this.toggleHide();
    }
  }

  updated(changedProperties) {
    if (changedProperties.has("boundary") && this.popper) {
      // Use setBoundary() rather than assigning directly — it resolves selector
      // strings to Elements. Assigning a raw string would break Popper's
      // preventOverflow modifier, which expects an Element.
      this.popper.boundaryElement = this.popper.setBoundary(this.boundary);
    }

    // Sync Popper positioning and body listeners whenever visibility changes.
    // This runs after Lit has reflected the data-show attribute to the host,
    // so the CSS that controls .popover display is already applied and Popper
    // can measure a visible element. Centralising the side effects here also
    // guards against external data-show / isPopoverVisible changes that would
    // otherwise bypass toggleShow()/toggleHide().
    if (changedProperties.has("isPopoverVisible") && this.popper) {
      if (this.isPopoverVisible) {
        // Reject visibility when disabled — force back to false so the next
        // updated() cycle runs the hide/cleanup path instead.
        if (this.disabled) {
          this.isPopoverVisible = false;
          return;
        }
        this.popper.show();
        document.body.addEventListener("mouseover", this._onBodyMouseover);
      } else {
        if (this._onBodyMouseover) {
          document.body.removeEventListener("mouseover", this._onBodyMouseover);
        }
        this.popper.hide();
      }
    }

    // If disabled becomes true while the popover is visible, force-hide so
    // aria-hidden, the body mouseover listener, and Popper stay in sync with
    // the CSS that hides the popover via :host([disabled]).
    if (
      changedProperties.has("disabled") &&
      this.disabled &&
      this.isPopoverVisible
    ) {
      this.isPopoverVisible = false;
    }
  }

  // function that renders the HTML and CSS into  the scope of the component
  render() {
    return html`
      <div
      id="popover"
      class="popover util_insetLg body-default"
      popover="manual"
      part="popover"
      role="tooltip"
      aria-hidden="${this.isPopoverVisible ? "false" : "true"}">
        <div id="arrow" class="arrow" data-popper-arrow part="arrow"></div>
        <slot></slot>
      </div>

      <span role="presentation" part="trigger">
        <slot name="trigger" data-trigger-placement="${this.placement}"></slot>
      </span>
    `;
  }
}
