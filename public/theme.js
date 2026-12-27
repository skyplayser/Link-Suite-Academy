// Darstellung vor dem ersten Bild setzen (Wert vom Hauptprozess), damit am Tag nichts dunkel aufblitzt. EPL-2.0, Link-Suite.
document.documentElement.dataset.theme = new URLSearchParams(location.search).get("theme") === "day" ? "day" : "night";
