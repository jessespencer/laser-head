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
] as const;

export function bindLevelPicker(
  trigger: HTMLElement,
  selected: Sim["sector"],
  onChange: (sector: Sim["sector"]) => void,
) {
  const dialog = document.createElement("dialog");
  dialog.id = "level-dialog";
  dialog.setAttribute("closedby", "any");
  dialog.setAttribute("aria-labelledby", "level-title");
  dialog.innerHTML = `
    <h2 id="level-title">Choose level</h2>
    <div class="levels"></div>
    <form method="dialog"><button>Back</button></form>`;
  trigger.closest(".cabinet")!.append(dialog);
  const picker = dialog.querySelector(".levels")!;
  const buttons = levels.map(({ sector, name, icon }, index) => {
    const button = document.createElement("button");
    const landmark = `<svg class="landmark" viewBox="0 0 32 16" aria-hidden="true">${icon}</svg>`;
    button.innerHTML = `
      ${landmark}
      <span>0${sector} ${name}</span>
      <svg class="level-check" viewBox="0 0 7 5" aria-hidden="true">
        <path fill="currentColor" d="M0 2h2v1h1V2h1V1h1V0h2v2H6v1H5v1H4v1H2V4H1V3H0z"/>
      </svg>`;
    function select() {
      picker.querySelector("[aria-current]")?.removeAttribute("aria-current");
      button.setAttribute("aria-current", "true");
      trigger.setAttribute("aria-label", `Choose level, Level 0${sector} ${name}`);
      trigger.innerHTML = `${landmark}<span role="tooltip">Choose level · 0${sector} ${name}</span>`;
    }
    if (sector === selected) select();
    button.onclick = () => {
      select();
      onChange(sector);
      dialog.close();
    };
    button.onkeydown = (event) => {
      if (!event.key.startsWith("Arrow")) return;
      event.preventDefault();
      const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
      buttons[(index + step + buttons.length) % buttons.length].focus();
    };
    picker.append(button);
    return button;
  });
  trigger.onclick = () => {
    trigger.focus();
    dialog.showModal();
    picker.querySelector<HTMLButtonElement>("[aria-current]")!.focus();
  };
  dialog.onclose = () => trigger.setAttribute("data-dismissed", "");
}
