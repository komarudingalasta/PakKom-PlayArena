// Leave running matches undisturbed. The browser activates updates once
// all tabs controlled by the previous worker are closed.
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register(new URL("../../sw.js", import.meta.url), {
    updateViaCache: "none"
  }).catch(error => console.warn("Mode luring tidak tersedia.", error));
}
