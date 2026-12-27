import type { Sim } from "./sim";
import "./level-select.css";

// Miniature landmarks on a 32 × 16 pixel grid.
const levels = [
  {
    sector: 1,
    name: "Flatirons",
    icon: `
      <path fill="var(--sun)" d="M21 2h5v1h1v1h1v5h-1v1h-1v1h-5v-1h-1V9h-1V4h1V3h1z"/>
      <path fill="var(--ridge)" d="M0 15L8 6l1 6L18 1l1 10 5-4 6 8z"/>
      <path fill="var(--stone)" d="M0 15L8 6l-4 9zm5 0L18 1l-6 14zm10 0l9-8-4 8z"/>
      <path fill="var(--sun)" d="M5 15L18 1l-3 6zm10 0l9-8-2 3z"/>
      <path fill="var(--pine)" d="M0 16v-2h8v-1h5v2h5v-2h3v-2h1V9h1v2h1v2h1v-2h1V9h1V6h1v3h1v2h1v2h1v2h1v1z"/>`,
  },
  {
    sector: 2,
    name: "Boulder",
    icon: `
      <path fill="var(--sun)" d="M4 1h2v1H4v3h3V4h1v2H7v1H3V6H2V3h1V2h1z"/>
      <path fill="var(--ridge)" d="M1 16V9h10v7zm20 0V8h10v8zM11 16V5h10v11z"/>
      <path fill="var(--stone)" d="M0 9h11v2H0zm21-1h11v2H21zM12 5h8v11h-8z"/>
      <path fill="var(--pine)" d="M10 6V4h2V3h2V2h1V0h2v2h1v1h2v1h2v2zm0 7v-2h12v2z"/>
      <path fill="var(--gold)" d="M14 6h4v1h1v3h-1v1h-4v-1h-1V7h1zM3 12h2v3H3zm4 0h2v3H7zm16-1h2v4h-2zm4 0h2v4h-2z"/>
      <path fill="var(--ink)" d="M15 7h1v1h2v1h-3zm0 6h2v3h-2z"/>`,
  },
  {
    sector: 3,
    name: "Denver",
    icon: `
      <path fill="var(--glass)" d="M1 16V9h5V5h2V2h1v3h3v11zm18 0V6h3V3h5v7h4v6z"/>
      <path fill="var(--ridge)" d="M0 16v-6h6v6zm8 0V6h5v10zm14 0V7h5v9z"/>
      <path fill="var(--stone)" d="M12 16V4h1V2h1V1h5v1h1v2h1v12z"/>
      <path fill="var(--ink)" d="M13 5h7v1h-7zm0 3h7v1h-7zm0 3h7v1h-7zm0 3h7v1h-7z"/>
      <path fill="var(--gold)" d="M2 12h2v1H2zm7-4h1v2H9zm0 4h1v2H9zm15-7h2v1h-2zm3 2h1v3h-1zm-1 1h3v1h-3z"/>
      <path fill="var(--pine)" d="M22 16v-1h1v-1h1v-2h1v-1h1V9h3v2h1v1h1v2h-1v1h2v1z"/>
      <path fill="var(--gold)" d="M27 11h1v1h-1zm-2 3h1v1h-1zm3-1h1v1h-1z"/>`,
  },
  {
    sector: 4,
    name: "Ski Train",
    icon: `
      <path fill="var(--glass)" d="M0 12 9 1l4 5 3-4 12 10z"/>
      <path fill="var(--stone)" d="M1 5h17l12 6v2H1z"/>
      <path fill="var(--ink)" d="M2 6h4v3H2zm5 0h4v3H7zm6 0h5l7 4H13z"/>
      <path fill="var(--sun)" d="M0 10h17l6 2H0zm26 0h3v1h-3z"/>
      <path fill="var(--pine)" d="M2 13h7v2H2zm13 0h9v2h-9zM0 15h32v1H0z"/>`,
  },
  {
    sector: 5,
    name: "Winter Park",
    icon: `
      <path fill="var(--ridge)" d="M0 14 9 2l6 7 7-9 10 14z"/>
      <path fill="var(--glass)" d="m4 9 5-7 4 5-4-2zm12-1 6-8 6 8-6-5z"/>
      <path fill="var(--pine)" d="M0 16v-4h1v-2h1V8h1v2h1v2h1v2h22v-3h1V9h1V7h1v2h1v2h1v5z"/>
      <path fill="var(--sun)" d="M13 3h5v1h2v5h-9V5h2z"/>
      <path fill="var(--ink)" d="M11 6h10v3H11zM13 9h5v2h-5z"/>
      <path fill="var(--glass)" d="M14 6h3v2h-3zm4 0h2v2h-2z"/>
      <path fill="var(--stone)" d="M6 8h4v2h3v1h5v2H9v-3H6zm6 5h13v-1h2v2h-2v1H12z"/>`,
  },
  {
    sector: 6,
    name: "Aspen",
    icon: `
      <path fill="var(--sun)" d="M24 0h4v1h1v4h-1v1h-4v-1h-1V1h1z"/>
      <path fill="var(--ridge)" d="M0 12 10 2l4 4 5-6 13 12z"/>
      <path fill="var(--stone)" d="m0 12 10-10-4 8 5-3-3 5zm10 0L19 0l-3 9 4-2-3 5z"/>
      <path fill="var(--glass)" d="M5 7l5-5 4 4 5-6 7 7-7-4-1 2-2-1-2 5-4-4zM0 13h32v1H0zm5 2h19v1H5z"/>`,
  },
  {
    sector: 7,
    name: "Arkansas River",
    icon: `
      <path fill="var(--glass)" d="M5 6h22v10H5z"/>
      <path fill="var(--stone)" d="M0 0h7v3h3v2h3v4H9v2H7v5H0zM32 1h-9v3h-4v5h5v3h3v4h5z"/>
      <path fill="var(--ridge)" d="M0 3h4v4h3v3H4v6H0zm32 1h-5v3h-4v2h5v4h4z"/>
      <path fill="var(--sun)" d="M12 10h9v3h-2v1h-5v-1h-2zM14 2h3v3h-3z"/>
      <path fill="currentColor" d="M9 14h3v1H9zm11 1h4v1h-4zm-5-8h3v2h-3z"/>`,
  },
  {
    sector: 8,
    name: "Sand Dunes",
    icon: `
      <path fill="var(--sun)" d="M5 1h5v1h1v1h1v5H3V3h1V2h1z"/>
      <path fill="var(--ridge)" d="M7 12 18 2l3 3 4-5 7 10v3z"/>
      <path fill="var(--glass)" d="m14 6 4-4 3 3-3-1zm7-1 4-5 4 6-4-3z"/>
      <path fill="var(--sun)" d="M0 12 10 7l9 4 8-3 5 2v6H0z"/>
      <path fill="var(--stone)" d="M0 15 10 7l-4 6 13-2 8-3-7 6 12-3v5H0z"/>
      <path fill="var(--ridge)" d="m11 16 12-4-4 4zm11 0 10-4v4z"/>`,
  },
  {
    sector: 9,
    name: "Denver Airport",
    icon: `
      <path fill="var(--ridge)" d="M0 11 9 3l3 3 5-5 8 10z"/>
      <path fill="var(--glass)" d="M1 10h22v5H1zm25-5h3v10h-3zm-2-2h7v3h-7z"/>
      <path fill="var(--text)" d="M0 11 3 9l2-5 2 5 1 1 2-2 2-7 2 7 2 2 1-1 2-5 2 5 3 2-5-1-3 2-4-2-4 2-3-2z"/>
      <path fill="var(--sun)" d="M0 15h32v1H0zm27-15h1v2h-1zm-2 6h5v1h-5z"/>
      <path fill="var(--ink)" d="M5 12h1v3H5zm6-1h2v4h-2zm8 1h1v3h-1z"/>`,
  },
] as const;

function levelLabel(sector: number) {
  return "Level " + String(sector).padStart(2, "0");
}

function levelArt(index: number) {
  const { sector, name, icon } = levels[index];
  return `
    <svg class="landmark" viewBox="0 0 32 16" aria-hidden="true">${icon}</svg>
    <span><span class="level-number">${levelLabel(sector)}</span> ${name}</span>`;
}

export function bindLevelPicker(
  trigger: HTMLButtonElement,
  selected: Sim["sector"],
  onChange: (sector: Sim["sector"]) => void,
) {
  const menu = document.createElement("div");
  menu.id = "level-menu";
  menu.popover = "auto";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", "Starting level");
  trigger.after(menu);
  trigger.popoverTargetElement = menu;

  let current = levels.findIndex(({ sector }) => sector === selected);
  let active = current;
  const options = levels.map(({ sector }, index) => {
    const option = document.createElement("div");
    option.id = "level-" + sector;
    option.setAttribute("role", "option");
    option.innerHTML = `
      ${levelArt(index)}
      <svg class="check" viewBox="0 0 7 5" aria-hidden="true">
        <path fill="currentColor" d="M0 2h2v1h1V2h1V1h1V0h2v2H6v1H5v1H4v1H2V4H1V3H0z"/>
      </svg>`;
    option.onpointermove = (event) => {
      if (event.pointerType === "mouse" && active !== index) highlight(index, false);
    };
    option.onmousedown = (event) => event.preventDefault();
    option.onclick = () => choose(index);
    menu.append(option);
    return option;
  });

  function showSelection() {
    const { sector, name } = levels[current];
    trigger.setAttribute("aria-label", `Starting level, ${levelLabel(sector)} ${name}`);
    trigger.innerHTML = `
      <span class="level-preview">
        ${levelArt(current)}
        <svg class="chevron" viewBox="0 0 9 5" aria-hidden="true">
          <path fill="currentColor" d="M0 0h3v1h1v1h1V1h1V0h3v1H8v1H7v1H6v1H5v1H4V4H3V3H2V2H1V1H0z"/>
        </svg>
      </span>`;
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === current)));
  }

  function choose(index: number) {
    current = index;
    showSelection();
    onChange(levels[index].sector);
    menu.hidePopover();
    trigger.focus({ preventScroll: true });
  }

  function highlight(index: number, scroll = true) {
    options[active].removeAttribute("data-active");
    active = index;
    options[active].setAttribute("data-active", "");
    trigger.setAttribute("aria-activedescendant", options[active].id);
    if (scroll) options[active].scrollIntoView({ block: "nearest" });
  }

  // Prefer opening below the button. In short windows, use the roomier
  // side and let the list scroll without pushing the controls around.
  function position() {
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(innerWidth - 24, Math.max(272, rect.width));
    menu.style.width = width + "px";
    const above = rect.top - 24;
    const below = innerHeight - rect.bottom - 24;
    const up = below < menu.scrollHeight + 8 && above > below;
    menu.style.left = Math.min(rect.left, innerWidth - width - 12) + "px";
    menu.style.maxHeight = (up ? above : below) + "px";
    menu.style.top = up ? "auto" : rect.bottom + 12 + "px";
    menu.style.bottom = up ? innerHeight - rect.top + 12 + "px" : "auto";
  }

  menu.onbeforetoggle = (event) => {
    const open = event.newState === "open";
    trigger.setAttribute("aria-expanded", String(open));
    if (open) {
      trigger.focus({ preventScroll: true });
      active = current;
      window.addEventListener("resize", position);
      requestAnimationFrame(() => {
        if (!menu.matches(":popover-open")) return;
        position();
        highlight(active);
      });
    } else {
      window.removeEventListener("resize", position);
      trigger.removeAttribute("aria-activedescendant");
      options[active].removeAttribute("data-active");
    }
  };
  trigger.onkeydown = (event) => {
    const open = menu.matches(":popover-open");
    const { key } = event;
    if (key === "Tab" || key === "Escape") {
      if (open) menu.hidePopover();
      return;
    }
    if (key === "Enter" || key === " ") {
      if (open) {
        event.preventDefault();
        choose(active);
      }
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    let next = levels.findIndex((_, i) =>
      levels[(i + active + 1) % levels.length].name[0].toLowerCase() === key.toLowerCase(),
    );
    if (next >= 0) next = (next + active + 1) % levels.length;
    if (key === "ArrowDown") next = Math.min(levels.length - 1, (open ? active : current) + 1);
    if (key === "ArrowUp") next = Math.max(0, (open ? active : current) - 1);
    if (key === "Home") next = 0;
    if (key === "End") next = levels.length - 1;
    if (next === -1) return;
    event.preventDefault();
    if (!open) menu.showPopover();
    highlight(next);
  };
  showSelection();
}
