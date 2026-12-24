// Huella para abrir Géminis (09/12/2026). Se activa solo en el equipo de Lucas, desde su app.
// Bloquea la app en este equipo: al abrirla (y al volver después de 5 minutos) pide la huella o el bloqueo de pantalla
// del celular, con una llave de acceso propia de geminisbahia.github.io. La huella no sale del celular: acá solo queda
// el número de la llave. En los equipos donde no se activó, no hace nada.
// Perfil Lucas con huella (09/12/2026): el sistema (que corre adentro de la app) le pregunta acá si la huella está
// activada y le pide confirmarla. Si se confirmó hace menos de 2 minutos (por ejemplo, al abrir la app) no la vuelve a pedir:
// una sola huella por entrada, como la app del banco.
var HUELLA = (function () {
  var CLAVE = "gem-huella", LLAVE = "gem-llave", NO = "gem-huella-no", FONDO_MIN = 5, ICONO = "/icono-192.png", VIGENTE_MS = 120000;
  var APP = /\/recepcion\//.test(location.pathname) ? "recepcion" : "dueno", verificadaEn = 0;
  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function poner(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } }
  function azar(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function aTexto(buf) { var b = new Uint8Array(buf), s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function aBytes(t) { t = t.replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function activa() { return !!leer(CLAVE); }

  async function disponible() {
    try { return !!(window.PublicKeyCredential && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
    catch (e) { return false; }
  }
  async function activar() {
    var c = await navigator.credentials.create({ publicKey: {
      rp: { id: location.hostname, name: "Géminis" },
      user: { id: azar(16), name: "Lucas · Géminis", displayName: "Lucas" },
      challenge: azar(32),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000, attestation: "none" } });
    poner(CLAVE, aTexto(c.rawId)); poner(NO, null); verificadaEn = Date.now();
  }
  async function verificar() {
    var id = leer(CLAVE); if (!id) return;
    await navigator.credentials.get({ publicKey: { challenge: azar(32), rpId: location.hostname,
      allowCredentials: [{ type: "public-key", id: aBytes(id) }], userVerification: "required", timeout: 60000 } });
    verificadaEn = Date.now();
  }

  function capa(html) {
    var d = document.createElement("div"); d.className = "capa"; d.style.zIndex = "5";
    d.innerHTML = '<div class="card"><img src="' + ICONO + '" alt="Géminis"><h1>Géminis</h1>' + html + '</div>';
    document.body.appendChild(d); return d;
  }

  // Pantalla de bloqueo: no deja ver ni tocar el sistema hasta que se confirme la huella
  var tapa = null;
  function bloquear(alAbrir) {
    if (tapa) return;
    tapa = capa('<button type="button" class="btn pri">Desbloquear con huella</button><p class="msg" role="alert"></p>');
    var b = tapa.querySelector("button"), m = tapa.querySelector(".msg");
    async function probar(sola) {
      b.disabled = true; m.textContent = "";
      try { await verificar(); var t = tapa; tapa = null; t.remove(); if (alAbrir) alAbrir(); return; }
      catch (e) { if (!sola) m.textContent = "No se pudo verificar. Tocá el botón para probar de nuevo."; }
      b.disabled = false;
    }
    b.addEventListener("click", function () { probar(false); });
    probar(true);   // la primera vez la pide sola; si el celular no la deja pedir sin tocar, queda el botón
  }

  // Primera vez en la app de Lucas: pregunta si quiere abrirla con la huella
  function ofrecer(alSeguir) {
    var d = capa('<p>¿Querés abrir Géminis con tu huella? Cada vez que abras la app te la va a pedir, y también si volvés después de ' + FONDO_MIN + ' minutos.</p>' +
      '<button type="button" class="btn pri" data-h="si">Activar huella</button><button type="button" class="btn sec" data-h="no">Ahora no</button><p class="msg" role="alert"></p>');
    var m = d.querySelector(".msg");
    d.querySelector('[data-h="no"]').addEventListener("click", function () { poner(NO, "1"); d.remove(); alSeguir(); });
    d.querySelector('[data-h="si"]').addEventListener("click", async function (ev) {
      ev.target.disabled = true; m.textContent = "";
      try { await activar(); d.remove(); alSeguir(); }
      catch (e) { ev.target.disabled = false; m.textContent = "No se pudo activar la huella en este equipo. Probá de nuevo o tocá Ahora no."; }
    });
  }

  // Si la app queda en segundo plano más de 5 minutos, al volver pide la huella de nuevo
  var oculto = 0;
  document.addEventListener("visibilitychange", function () {
    if (!activa()) return;
    if (document.visibilityState === "hidden") oculto = Date.now();
    else if (oculto && Date.now() - oculto > FONDO_MIN * 60000) { oculto = 0; bloquear(null); }
  });

  // Pedidos del sistema (que corre adentro de la app, en un marco de Google): solo se atienden de páginas de Apps Script
  // y la respuesta vuelve únicamente a quien preguntó. La llave de Lucas sale solo con la huella confirmada.
  var ORIGEN_SISTEMA = /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/;
  addEventListener("message", function (e) {
    var d = e.data;
    if (!d || typeof d !== "object" || d.gem !== "huella" || !e.source || !ORIGEN_SISTEMA.test(e.origin)) return;
    try { if (e.source === window || e.source.top !== window) return; } catch (er) { return; } // solo el sistema que corre adentro de esta misma app
    function responder(x) { x.gem = "huella-r"; x.id = String(d.id || ""); x.app = APP; try { e.source.postMessage(x, e.origin); } catch (er) { } }
    function error(er) { responder({ ok: false, motivo: String(er && er.name || er || "") }); }
    if (d.accion === "estado") { disponible().then(function (si) { responder({ ok: true, activa: activa(), disponible: si, llave: APP === "dueno" && activa() && !!leer(LLAVE) }); }, error); return; }
    if (d.accion === "confirmar") {   // confirma la huella ya activada (no la activa)
      if (!activa()) { responder({ ok: false, motivo: "SIN_HUELLA" }); return; }
      if (Date.now() - verificadaEn < VIGENTE_MS) { responder({ ok: true }); return; }
      verificar().then(function () { responder({ ok: true }); }, error); return;
    }
    // Llave de Lucas (24/12/2026): se guarda en esta app y se entrega solo con la huella confirmada. Así no hace falta volver a Google.
    if (d.accion === "guardarLlave") {
      if (APP !== "dueno" || !activa() || !/^[0-9a-f]{64}$/.test(String(d.llave || ""))) { responder({ ok: false, motivo: "NO" }); return; }
      poner(LLAVE, String(d.llave)); try { navigator.storage.persist(); } catch (er) { }
      responder({ ok: leer(LLAVE) === String(d.llave) }); return;
    }
    if (d.accion === "olvidarLlave") { poner(LLAVE, null); responder({ ok: true }); return; }
    if (d.accion === "llave") {
      if (APP !== "dueno" || !activa() || !leer(LLAVE)) { responder({ ok: false, motivo: "SIN_LLAVE" }); return; }
      (Date.now() - verificadaEn < VIGENTE_MS ? Promise.resolve() : verificar()).then(function () { responder({ ok: true, llave: leer(LLAVE) }); }, error); return;
    }
    if (d.accion === "activar") {     // solo la pide el sistema justo después de que el dueño se vinculó con su cuenta de Google
      if (activa()) { (Date.now() - verificadaEn < VIGENTE_MS ? Promise.resolve() : verificar()).then(function () { responder({ ok: true }); }, error); return; }
      activar().then(function () { responder({ ok: true }); }, error);
    }
  });

  return {
    activa: activa, disponible: disponible, activar: activar, verificar: verificar,
    bloquear: bloquear, ofrecer: ofrecer,
    rechazada: function () { return !!leer(NO); },
    quitar: function () { poner(CLAVE, null); poner(LLAVE, null); verificadaEn = 0; }
  };
})();
