import { parse } from "exifr";
import { drawRings, drawSky, url, type Photo } from "./rings";
import lake from "./examples/1470770841072-f978cf4d019e.jpg";
import wave from "./examples/1502680390469-be75c86b636f.jpg";
import sunset from "./examples/1511895426328-dc8714191300.jpg";
import portrait from "./examples/1517841905240-472988babdf9.jpg";

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const picker = $<HTMLInputElement>("#picker");
const info = $<HTMLDialogElement>("#info");
const viewer = $<HTMLDialogElement>("#viewer");
const confirm = $<HTMLDialogElement>("#confirm");
const addButtons = document.querySelectorAll<HTMLButtonElement>("[data-add]");
const headline = $("#headline");
const description = $("#description");
const initialTitle = headline.innerHTML;
const initialCopy = description.innerHTML;
const currentYear = new Date().getFullYear();
const examples: Photo[] = [
  { id: "lake", date: currentYear + "-02-21", example: lake },
  { id: "friends", date: (currentYear - 1) + "-10-27", example: sunset },
  { id: "wave", date: (currentYear - 2) + "-08-11", example: wave },
  { id: "portrait", date: (currentYear - 4) + "-05-02", example: portrait },
];

let photos: Photo[] = [];
let selectedYear = "";
let slides: Photo[] = [];
let slide = 0;
let uploading = false;
let noticeTimeout: number;
const inRoll = () => location.hash === "#rullino";
const year = (p: Photo) => p.date.slice(0, 4);
const visible = () => !photos.length ? examples : photos.filter(p => !selectedYear || year(p) === selectedYear);
const formatted = (photo: Photo, dateStyle: "long" | "short" = "long") =>
  new Date(photo.date + "T12:00").toLocaleDateString("it-IT", { dateStyle });
const writeHeaders = { "X-Nexus": "1" };

function notify(text: string, duration = 4000) {
  const notice = $("#notice");
  window.clearTimeout(noticeTimeout);
  notice.textContent = text;
  notice.hidden = false;
  if (duration) noticeTimeout = window.setTimeout(() => notice.hidden = true, duration);
}

function renderHome() {
  const years = [...new Set(photos.map(year))];
  if (!years.includes(selectedYear)) selectedYear = "";
  const filters = $("#filters");
  filters.hidden = years.length < 2;
  if (!photos.length) {
    headline.innerHTML = initialTitle;
    description.innerHTML = initialCopy;
  } else {
    headline.textContent = "Gli Anelli";
    const count = visible().length;
    const summary = selectedYear || (years.length === 1 ? years[0] : years.length + " anni");
    description.textContent = count + " foto · " + summary;
    const hint = document.createElement("span");
    hint.textContent = "Tocca una foto per riaprire il ricordo.";
    description.append(document.createElement("br"), hint);
    filters.replaceChildren();
    for (const value of ["", ...years]) {
      const button = document.createElement("button");
      button.textContent = value || "Tutto";
      button.setAttribute("aria-pressed", String(value === selectedYear));
      button.onclick = () => { selectedYear = value; renderHome(); };
      filters.append(button);
    }
  }
  paint();
}

function paint() {
  drawRings(visible(), openPhoto, photos);
}

function renderRoll() {
  const gallery = $("#gallery");
  gallery.replaceChildren();
  $(".empty").hidden = photos.length > 0;
  let lastYear = "";
  let group: HTMLElement;
  for (const photo of photos) {
    if (year(photo) !== lastYear) {
      lastYear = year(photo);
      const heading = document.createElement("h2");
      heading.textContent = lastYear;
      const count = document.createElement("small");
      count.textContent = photos.filter(p => year(p) === lastYear).length + " foto";
      heading.append(count);
      group = document.createElement("div");
      group.className = "tiles";
      gallery.append(heading, group);
    }
    const button = document.createElement("button");
    const img = new Image();
    img.loading = "lazy";
    img.src = url(photo, true);
    img.alt = "";
    const time = document.createElement("time");
    time.dateTime = photo.date;
    time.textContent = formatted(photo).split(" ").slice(0, -1).join(" ");
    button.setAttribute("aria-label", formatted(photo));
    button.append(img, time);
    button.onclick = () => openPhoto(photo);
    group!.append(button);
  }
}

function render() {
  $("#home").hidden = inRoll();
  $(".roll").hidden = !inRoll();
  for (const link of document.querySelectorAll("nav a")) {
    if (link.getAttribute("href") === (inRoll() ? "#rullino" : "#anelli")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (inRoll()) renderRoll();
  else renderHome();
}

function showSlide(offset: number) {
  slide = (slide + offset + slides.length) % slides.length;
  const photo = slides[slide];
  const full = $<HTMLImageElement>("#full");
  full.src = url(photo);
  full.alt = "Foto del " + formatted(photo);
  $("#caption").textContent = (photo.example ? "Esempio · " : "") + formatted(photo);
  $("#position").textContent = (slide + 1) + " / " + slides.length;
  $("#delete").hidden = !!photo.example;
  $(".previous").hidden = $(".next").hidden = slides.length < 2;
}

function openPhoto(photo: Photo) {
  slides = inRoll() ? [...photos] : visible();
  slide = slides.indexOf(photo);
  showSlide(0);
  viewer.showModal();
}

$(".previous").onclick = () => showSlide(-1);
$(".next").onclick = () => showSlide(1);
viewer.onkeydown = event => {
  if (event.key === "ArrowLeft") showSlide(-1);
  if (event.key === "ArrowRight") showSlide(1);
};
let touchX = 0;
viewer.ontouchstart = e => { touchX = e.touches[0].clientX; };
viewer.ontouchend = e => {
  const distance = touchX - e.changedTouches[0].clientX;
  if (Math.abs(distance) > 60 && window.visualViewport?.scale === 1) showSlide(Math.sign(distance));
};
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-info]")) {
  button.onclick = () => info.showModal();
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector<HTMLButtonElement>(".dismiss")!.onclick = () => dialog.close();
  dialog.onclick = e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  };
}

$("#delete").onclick = () => {
  $("#delete-error").textContent = "";
  confirm.showModal();
};
const remove = $<HTMLButtonElement>("#remove");
remove.onclick = async () => {
  remove.disabled = true;
  const current = slides[slide];
  try {
    const response = await fetch(url(current), { method: "DELETE", headers: writeHeaders });
    if (!response.ok && response.status !== 404) throw new Error();
    photos = photos.filter(photo => photo.id !== current.id);
    confirm.close();
    viewer.close();
    render();
    notify("Foto eliminata");
  } catch {
    $("#delete-error").textContent = "Impossibile eliminare la foto. Riprova.";
  } finally {
    remove.disabled = false;
  }
};

async function prepare(file: File) {
  if (file.type === "image/svg+xml" || file.size > 55 * 1024 ** 2) throw new Error("Formato o dimensioni non supportati.");
  const exif = await parse(file, ["DateTimeOriginal", "CreateDate"]).catch(() => null);
  const day = exif?.DateTimeOriginal ?? exif?.CreateDate;
  const captured = day instanceof Date && Number.isFinite(day.valueOf()) ? day : new Date(file.lastModified || Date.now());
  const date = [captured.getFullYear(), captured.getMonth() + 1, captured.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");

  // Render one photo at a time. The browser applies orientation and discards GPS and other EXIF.
  const source = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const img = new Image();
    img.src = source;
    await img.decode().catch(() => { throw new Error("Formato non leggibile. Prova una foto JPEG o PNG."); });
    const factor = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .92));
    if (!blob) throw new Error("Impossibile preparare la foto.");
    return { date, blob };
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = canvas.height = 0;
  }
}

async function load() {
  const response = await fetch("/api/photos");
  if (!response.ok) throw new Error();
  photos = await response.json();
  photos.sort((a, b) => b.date.localeCompare(a.date));
  render();
}

async function upload(files: File[]) {
  if (!files.length || uploading) return;
  uploading = true;
  addButtons.forEach(button => button.disabled = true);
  let added = 0, skipped = 0, failed = 0, error = "";
  try {
    // Refresh the key and list in case another tab changed the Vault.
    await load();
    for (const [index, file] of files.entries()) {
      notify(`Caricamento · ${index + 1} di ${files.length}`, 0);
      try {
        const { date, blob } = await prepare(file);
        const response = await fetch("/api/photos?date=" + date, { method: "POST", headers: writeHeaders, body: blob });
        if (!response.ok) {
          const reason = response.status < 500 || response.status === 507 ? await response.text() : "";
          throw new Error(reason || "Caricamento non riuscito. Riprova.");
        }
        const entry: Photo = await response.json();
        if (response.status === 201) added++;
        else skipped++;
        if (!photos.some(photo => photo.id === entry.id)) photos.push(entry);
      } catch (err) {
        failed++;
        error = err instanceof TypeError ? "Controlla la connessione." : (err as Error).message;
      }
    }
    photos.sort((a, b) => b.date.localeCompare(a.date));
    selectedYear = "";
    render();
    const summary = [
      added ? (added === 1 ? "1 foto aggiunta" : added + " foto aggiunte") : "",
      skipped ? (skipped === 1 ? "1 foto già presente" : skipped + " foto già presenti") : "",
      failed ? (failed === 1 ? "1 foto non caricata" : failed + " foto non caricate") + ". " + error : "",
    ].filter(Boolean);
    notify(summary.join(" · "), failed ? 7500 : 3300);
  } catch {
    notify("Impossibile aprire il Vault. Riprova tra poco.");
  } finally {
    uploading = false;
    addButtons.forEach(button => button.disabled = false);
  }
}

addButtons.forEach(button => button.onclick = () => picker.click());
picker.onchange = () => {
  void upload(Array.from(picker.files ?? []));
  picker.value = "";
};
window.ondragover = e => {
  if (!e.dataTransfer?.types.includes("Files")) return;
  e.preventDefault();
  if (!uploading && !document.querySelector("dialog[open]")) $("#drop").hidden = false;
};
window.ondragleave = e => { if (!e.relatedTarget) $("#drop").hidden = true; };
window.ondrop = e => {
  e.preventDefault();
  $("#drop").hidden = true;
  if (e.dataTransfer && !document.querySelector("dialog[open]")) void upload([...e.dataTransfer.files]);
};
window.onhashchange = () => { render(); window.scrollTo(0, 0); };
window.onresize = drawSky;
drawSky();
new ResizeObserver(paint).observe($(".cosmos"));
document.fonts.ready.then(paint);
load().catch(() => {
  render();
  notify("Impossibile aprire il Vault. Ricarica la pagina per riprovare.", 0);
});
