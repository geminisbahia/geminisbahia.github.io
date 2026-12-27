// Vigía (27/12/2026): que la app nunca quede en blanco. El sistema corre en un marco adentro de la app. Si el celular
// cierra ese marco por falta de memoria mientras se usa otra aplicación, la app queda abierta pero vacía. Al volver, acá
// se comprueba que el sistema siga vivo y, si no contesta, se vuelve a cargar solo. Si está bien, no se toca nada.
var VIGIA = (function () {
  var ORIGEN = /^https:\/\/[a-z0-9-]+-script\.googleusercontent\.com$/;
  var marco, espera, url, gira, sinRed, tarda;
  var abierto = false, cargando = false, sabe = false, vuelta = 0, intento = 0, cuenta = 0, conMarco = 0, sinCable = false;
  var ped = null; // comprobación en curso

  function visible() { return document.visibilityState === "visible"; }
  // La página de Google lleva dos marcos adentro. Si el celular mató el sistema, esos marcos ya no están.
  function armado() { try { var w = marco.contentWindow; return !!w && w.length > 0 && w[0].length > 0; } catch (e) { return false; } }
  function tapar(tarde) {
    vuelta++; espera.hidden = false; espera.classList.remove("fuera");
    gira.hidden = sinCable; sinRed.hidden = !sinCable; tarda.hidden = sinCable || !tarde;
  }
  function destapar() { var v = ++vuelta; espera.classList.add("fuera"); setTimeout(function () { if (v === vuelta) espera.hidden = true; }, 400); }

  function cargar() {
    ped = null; cargando = true; cuenta = 0; conMarco = 0; intento++;
    if (!navigator.onLine) { sinCable = true; tapar(false); return; }
    sinCable = false; tapar(intento > 1);
    var n = marco.cloneNode(false); n.removeAttribute("src"); n.hidden = false; n.style.height = "";
    marco.replaceWith(n); marco = n; marco.src = url;
  }
  function listo() { cargando = false; intento = 0; destapar(); }

  // Mientras carga: solo cuenta el tiempo con la app a la vista (en segundo plano el celular la frena)
  setInterval(function () {
    if (!abierto || !visible() || sinCable) return;
    if (cargando) {
      cuenta++;
      conMarco = armado() ? conMarco + 1 : 0;
      if (conMarco >= (sabe ? 20 : 4)) { listo(); return; }   // versión del sistema que todavía no avisa
      if (cuenta === 24) tapar(true);
      if (cuenta >= 50 && intento < 3) cargar();
    } else if (++cuenta % 20 === 0 && !armado()) revisar();
  }, 500);

  function preguntar() { try { marco.contentWindow[0][0].postMessage({ gem: "ping" }, "*"); } catch (e) { } }
  function revisar() {
    if (cargando || ped) return;
    var p = ped = { vacio: 0 };
    function sigue() { return ped === p && visible(); }
    if (!armado()) { setTimeout(function () { if (ped !== p) return; ped = null; if (!armado()) cargar(); }, 400); return; }
    if (!sabe) { ped = null; return; }
    preguntar();
    setTimeout(function () { if (sigue()) { tapar(false); preguntar(); } }, 2500);
    setTimeout(function () { if (sigue()) preguntar(); }, 5500);
    setTimeout(function () { if (ped !== p) return; ped = null; if (visible()) cargar(); else destapar(); }, 9000);
  }

  addEventListener("message", function (e) {
    var d = e.data;
    if (!d || typeof d !== "object" || !e.source || !ORIGEN.test(e.origin)) return;
    try { if (e.source.parent.parent !== marco.contentWindow) return; } catch (er) { return; }   // solo el sistema que se ve ahora
    if (d.gem === "recargar") { intento = 0; cargar(); return; }
    if (d.gem !== "vivo") return;
    sabe = true;
    if (cargando) { listo(); return; }
    if (!ped) return;
    if (d.ve === "vacio" && ++ped.vacio < 3) { var p = ped; setTimeout(function () { if (ped === p) preguntar(); }, 1200); return; }
    var mal = d.ve === "vacio"; ped = null;
    if (mal) cargar(); else if (!espera.hidden) destapar();
  });

  function alVolver() {
    if (!abierto || !visible()) return;
    if (sinCable) { if (navigator.onLine) { intento = 0; cargar(); } return; }
    if (cargando) return;
    marco.style.height = "calc(100% - 1px)"; var m = marco; setTimeout(function () { m.style.height = ""; }, 150);   // obliga a dibujar de nuevo
    revisar();
  }
  document.addEventListener("visibilitychange", function () { if (visible()) alVolver(); else if (ped) { ped = null; if (!cargando && !espera.hidden) destapar(); } });
  addEventListener("pageshow", function (e) { if (e.persisted) alVolver(); });
  addEventListener("online", function () { if (abierto && sinCable) { intento = 0; cargar(); } });

  return { abrir: function (m, es, u) {
    if (abierto) return; abierto = true; marco = m; espera = es; url = u;
    gira = document.getElementById("gira"); sinRed = document.getElementById("sinRed");
    tarda = document.createElement("div"); tarda.hidden = true;
    tarda.innerHTML = '<p>Está tardando más de lo normal.</p><button type="button" class="btn sec">Volver a cargar</button>';
    tarda.querySelector("button").addEventListener("click", function () { intento = 0; cargar(); });
    gira.parentNode.appendChild(tarda);
    cargar();
  } };
})();
