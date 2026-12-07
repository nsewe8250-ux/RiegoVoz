let modo = "automatico";
let tamanoLetra = 18;
let riegoAnterior = null;
let ultimoMensaje = null;

const temaComandos = "riegoVoz/prueba-7KQ9/comando";
const temaEstado = "riegoVoz/prueba-7KQ9/estado";

let mqttClient = null;
let ultimoEstado = "Estado del riego: Desconocido";

// Actualizar mensaje de conexión
function mostrarConexion(mensaje, color) {
    const conexion = document.getElementById("conexion");

    conexion.textContent = mensaje;
    conexion.style.color = color;
    conexion.style.fontWeight = "bold";
}

// Hablar por voz
function hablar(texto) {
    if (!("speechSynthesis" in window)) return;

    speechSynthesis.cancel();

    const voz = new SpeechSynthesisUtterance(texto);
    voz.lang = "es-MX";
    voz.rate = 0.9;

    speechSynthesis.speak(voz);
}

// Actualizar alerta visual
function actualizarAlerta(estaActivo) {
    const alerta = document.getElementById("alertaRiego");
    const icono = document.getElementById("iconoRiego");
    const titulo = document.getElementById("tituloRiego");
    const mensaje = document.getElementById("mensajeRiego");

    if (estaActivo) {
        alerta.className = "alerta activado";
        icono.textContent = "💧";
        titulo.textContent = "RIEGO ACTIVADO";
        mensaje.textContent =
            "El sistema está regando. El agua está en funcionamiento.";
    } else {
        alerta.className = "alerta detenido";
        icono.textContent = "⏹️";
        titulo.textContent = "RIEGO DETENIDO";
        mensaje.textContent =
            "El sistema no está regando. El paso de agua está detenido.";
    }
}

// Conectar con MQTT
function conectarMQTT() {
    if (typeof mqtt === "undefined") {
        mostrarConexion("Error: no se cargó MQTT.js", "#b42318");
        return;
    }

    mostrarConexion("Conectando al servidor MQTT...", "#b7791f");

    mqttClient = mqtt.connect(
        "wss://broker.hivemq.com:8884/mqtt"
    );

    mqttClient.on("connect", function() {
        mostrarConexion(
            "Servidor MQTT conectado. Esperando ESP32...",
            "#b7791f"
        );

        ultimoMensaje = null;
        mqttClient.subscribe(temaEstado);
    });

    mqttClient.on("message", function(tema, mensaje) {
        const informacion = mensaje.toString();
        const partes = informacion.split(" | ");

        if (partes.length < 3) return;

        // Registrar recepción de datos
        ultimoMensaje = Date.now();

        mostrarConexion("✅ ESP32 CONECTADO", "#16833b");

        document.getElementById("humedad").textContent =
            partes[0];

        modo = partes[1].replace("Modo: ", "");

        document.getElementById("modoActual").textContent =
            "Modo seleccionado: " + modo;

        ultimoEstado = partes[2].replace(
            "Riego: ",
            "Estado del riego: "
        );

        document.getElementById("estado").textContent =
            ultimoEstado;

        const nuevoEstado = partes[2].includes("activado");

        actualizarAlerta(nuevoEstado);

        // Avisar solamente cuando cambia el riego
        if (riegoAnterior !== null &&
            nuevoEstado !== riegoAnterior) {

            hablar(nuevoEstado
                ? "Aviso: el riego se ha activado."
                : "Aviso: el riego se ha detenido."
            );
        }

        riegoAnterior = nuevoEstado;
    });

    mqttClient.on("error", function() {
        mostrarConexion("⚠️ Error del servidor MQTT", "#b42318");
    });

    mqttClient.on("offline", function() {
        mostrarConexion("⚠️ Servidor MQTT desconectado", "#b42318");
    });
}

// Comprobar si el ESP32 sigue enviando datos
setInterval(function() {
    if (!mqttClient || !mqttClient.connected) return;

    if (ultimoMensaje === null ||
        Date.now() - ultimoMensaje > 6000) {

        mostrarConexion(
            "⚠️ ESP32 SIN COMUNICACIÓN",
            "#b42318"
        );
    }
}, 1000);

// Enviar comandos
function enviarComando(comando) {
    if (!mqttClient || !mqttClient.connected) {
        hablar("No hay conexión con el servidor.");
        alert("RiegoVoz todavía no está conectado.");
        return false;
    }

    mqttClient.publish(temaComandos, comando);
    return true;
}

// Seleccionar modo
function seleccionarModo(nuevoModo) {
    if (enviarComando(nuevoModo)) {
        modo = nuevoModo;

        document.getElementById("modoActual").textContent =
            "Modo seleccionado: " + modo;

        hablar(modo === "manual"
            ? "Modo manual seleccionado."
            : "Modo automático seleccionado."
        );
    }
}

// Activar riego
function activarRiego() {
    if (modo !== "manual") {
        hablar("Primero debes seleccionar el modo manual.");
        alert("Selecciona primero el modo manual.");
        return;
    }

    if (enviarComando("activar")) {
        hablar("Orden de activar el riego enviada.");
    }
}

// Detener riego
function detenerRiego() {
    if (modo !== "manual") {
        hablar("Primero debes seleccionar el modo manual.");
        alert("Selecciona primero el modo manual.");
        return;
    }

    if (enviarComando("detener")) {
        hablar("Orden de detener el riego enviada.");
    }
}

// Control por voz
function controlVoz() {
    const Reconocimiento =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!Reconocimiento) {
        alert("Tu navegador no admite reconocimiento de voz.");
        return;
    }

    const reconocimiento = new Reconocimiento();

    reconocimiento.lang = "es-MX";
    reconocimiento.continuous = false;
    reconocimiento.interimResults = false;
    reconocimiento.maxAlternatives = 3;

    reconocimiento.onstart = function() {
        hablar("Te escucho. Di tu instrucción.");
    };

    reconocimiento.onresult = function(event) {
        const comando = event.results[0][0].transcript
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        console.log("Comando reconocido:", comando);

        if (comando.includes("modo automatico")) {
            seleccionarModo("automatico");

        } else if (comando.includes("modo manual")) {
            seleccionarModo("manual");

        } else if (comando.includes("activar riego")) {
            activarRiego();

        } else if (comando.includes("detener riego")) {
            detenerRiego();

        } else {
            hablar("No reconocí esa instrucción. Intenta nuevamente.");
        }
    };

    reconocimiento.onerror = function(event) {
        alert("Error de reconocimiento: " + event.error);
    };

    reconocimiento.start();
}

// Leer información
function leerPantalla() {
    const humedad =
        document.getElementById("humedad").textContent;

    const conexion =
        document.getElementById("conexion").textContent;

    hablar(
        "Información de RiegoVoz. " +
        "Modo actual: " + modo + ". " +
        humedad + ". " +
        ultimoEstado + ". " +
        conexion
    );
}

// Cambiar tamaño de letra
function cambiarLetra(cambio) {
    tamanoLetra += cambio;

    if (tamanoLetra > 30) tamanoLetra = 30;
    if (tamanoLetra < 14) tamanoLetra = 14;

    document.documentElement.style.setProperty(
        "--tamano-letra",
        tamanoLetra + "px"
    );

    hablar("Tamaño de letra actualizado.");
}

// Iniciar conexión
window.addEventListener("load", conectarMQTT);