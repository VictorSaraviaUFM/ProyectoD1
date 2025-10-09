const STORAGE_KEY = "prestamos";
const STORAGE_ANALISTA = "analista_activo";
const ROUTES = new Set(["agregar", "buscar", "estadistica"]);

const ANALISTAS = [
  {
    id: "an-01",
    nombre: "Camila Duarte",
    usuario: "camila",
    password: "camila123",
  },
  {
    id: "an-02",
    nombre: "Marcos Herrera",
    usuario: "marcos",
    password: "marcos123",
  },
  {
    id: "an-03",
    nombre: "Lucia Sandoval",
    usuario: "lucia",
    password: "lucia123",
  },
];

let prestamos = [];
let rutaActual = "agregar";
let terminoBusqueda = "";
let resultadosBusqueda = [];
let prestamoSeleccionadoId = null;
let toastTimeoutId;
let pieResizeHandler = null;
let analistaActivo = null;

function getPrestamos() {
  try {
    const datos = localStorage.getItem(STORAGE_KEY);
    if (!datos) {
      return [];
    }
    const parsed = JSON.parse(datos);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("No se pudo leer la informacion de localStorage", error);
    showToast("No se pudo leer la informacion guardada.", "error");
    return [];
  }
}

function setPrestamos(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
  } catch (error) {
    console.error("No se pudo guardar la informacion en localStorage", error);
    showToast("No se pudo guardar la informacion.", "error");
  }
}

function clearPieResizeHandler() {
  if (pieResizeHandler) {
    window.removeEventListener("resize", pieResizeHandler);
    pieResizeHandler = null;
  }
}

function ensureDemoPrestamo() {
  const existeDemo = prestamos.some(
    (item) => item.nombre === "Cliente demo" && Number(item.mora) === 10
  );
  if (existeDemo) {
    return;
  }

  const demo = normalizePrestamo(
    {
      id: nextId(prestamos),
      nombre: "Cliente demo",
      telefono: "5555-1010",
      monto: 5000,
      pagado: 0,
      mora: 10,
      estado: "no completado",
    },
    prestamos.length
  );

  prestamos.push(demo);
  setPrestamos(prestamos);
}

function guardarAnalistaActivo(analista) {
  if (analista) {
    localStorage.setItem(
      STORAGE_ANALISTA,
      JSON.stringify({ usuario: analista.usuario })
    );
  } else {
    localStorage.removeItem(STORAGE_ANALISTA);
  }
}

function actualizarUIAnalista() {
  const badge = document.getElementById("analistaBadge");
  const btnLogout = document.getElementById("btnLogout");
  if (badge) {
    if (analistaActivo) {
      badge.textContent = `Analista: ${analistaActivo.nombre}`;
      badge.classList.add("analista-badge--visible");
    } else {
      badge.textContent = "";
      badge.classList.remove("analista-badge--visible");
    }
  }

  if (btnLogout) {
    if (analistaActivo) {
      btnLogout.disabled = false;
    } else {
      btnLogout.disabled = true;
    }
  }

  document.querySelectorAll(".nav-item").forEach((boton) => {
    const route = boton.dataset.route;
    if (!ROUTES.has(route)) {
      return;
    }
    if (analistaActivo) {
      boton.disabled = false;
      boton.classList.remove("nav-item--disabled");
    } else {
      boton.disabled = true;
      boton.classList.add("nav-item--disabled");
    }
  });
}

function restaurarAnalista() {
  try {
    const almacenado = localStorage.getItem(STORAGE_ANALISTA);
    if (!almacenado) {
      analistaActivo = null;
      actualizarUIAnalista();
      return;
    }
    const datos = JSON.parse(almacenado);
    const analista = ANALISTAS.find(
      (item) => item.usuario === datos.usuario
    );
    analistaActivo = analista || null;
  } catch (error) {
    console.error("No se pudo restaurar la sesion del analista", error);
    analistaActivo = null;
  }
  actualizarUIAnalista();
}

function nextId(lista) {
  if (!lista.length) {
    return 1;
  }
  const maxId = lista.reduce((max, item) => {
    const id = Number(item.id) || 0;
    return id > max ? id : max;
  }, 0);
  return maxId + 1;
}

function formatMoney(valor) {
  const numero = Number(valor);
  if (Number.isNaN(numero)) {
    return "Q 0.00";
  }
  try {
    return `Q ${numero.toLocaleString("es-GT", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  } catch (_error) {
    return `Q ${numero.toFixed(2)}`;
  }
}

function percent(valor) {
  const numero = Number(valor);
  if (Number.isNaN(numero)) {
    return "0.0%";
  }
  return `${numero.toFixed(1)}%`;
}

function calcFaltante(prestamo) {
  const monto = Number(prestamo.monto) || 0;
  const pagado = Number(prestamo.pagado) || 0;
  return Math.max(Number((monto - pagado).toFixed(2)), 0);
}

function normalizePrestamo(item, index = 0) {
  const rawMonto = item.monto !== undefined ? item.monto : item.prestamo;
  const montoNumero = Number(rawMonto);
  const monto = Number.isNaN(montoNumero)
    ? 0
    : Number(montoNumero.toFixed(2));

  const rawPagado =
    item.pagado !== undefined
      ? item.pagado
      : item.estado === "completado"
      ? monto
      : 0;
  let pagadoNumero = Number(rawPagado);
  pagadoNumero = Number.isNaN(pagadoNumero) ? 0 : pagadoNumero;
  let pagado = Number(pagadoNumero.toFixed(2));
  if (pagado > monto) {
    pagado = monto;
  }

  const rawMora = Number(item.mora);
  const mora = Number.isNaN(rawMora) ? 0 : Number(rawMora.toFixed(2));

  const idParseado = Number(item.id);
  const id =
    Number.isInteger(idParseado) && idParseado > 0 ? idParseado : index + 1;

  const nombre =
    typeof item.nombre === "string"
      ? item.nombre.trim()
      : String(item.nombre ?? "");
  const telefono =
    typeof item.telefono === "string"
      ? item.telefono.trim()
      : String(item.telefono ?? "");

  let estado = item.estado === "completado" ? "completado" : "no completado";
  if (calcFaltante({ monto, pagado }) <= 0) {
    estado = "completado";
    pagado = monto;
  }

  return {
    id,
    nombre,
    telefono,
    monto,
    pagado,
    mora,
    estado,
  };
}

function showToast(mensaje, tipo = "info") {
  const toast = document.querySelector(".toast");
  if (!toast) {
    return;
  }

  toast.textContent = mensaje;
  toast.classList.remove("toast--exito", "toast--error", "toast--info");

  if (tipo === "exito") {
    toast.classList.add("toast--exito");
  } else if (tipo === "error") {
    toast.classList.add("toast--error");
  } else {
    toast.classList.add("toast--info");
  }

  toast.classList.add("toast--visible");

  if (toastTimeoutId) {
    clearTimeout(toastTimeoutId);
  }

  toastTimeoutId = setTimeout(() => {
    toast.classList.remove("toast--visible");
  }, 3200);
}

function limpiarErrores(form) {
  const errores = form.querySelectorAll(".mensaje-error");
  errores.forEach((elemento) => {
    elemento.textContent = "";
  });
  const camposInvalidos = form.querySelectorAll("[aria-invalid='true']");
  camposInvalidos.forEach((campo) => {
    campo.removeAttribute("aria-invalid");
  });
}

function mostrarError(campo, mensaje) {
  const error = document.getElementById(
    `error${campo.id.charAt(0).toUpperCase()}${campo.id.slice(1)}`
  );
  if (error) {
    error.textContent = mensaje;
  }
  campo.setAttribute("aria-invalid", "true");
}

function exportarJSON() {
  if (!prestamos.length) {
    showToast("No hay informacion para exportar.", "error");
    return;
  }

  const contenido = JSON.stringify(prestamos, null, 2);
  const blob = new Blob([contenido], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "prestamos.json";
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
  showToast("Archivo exportado correctamente.", "exito");
}

function renderTablaPrestamosAgregar(lista) {
  const cuerpo = document.getElementById("tablaPrestamos");
  const mensajeVacio = document.getElementById("mensajeVacioAgregar");
  if (!cuerpo || !mensajeVacio) {
    return;
  }
  cuerpo.textContent = "";

  if (!lista.length) {
    mensajeVacio.textContent = "No hay prestamos registrados todavia.";
    return;
  }

  mensajeVacio.textContent = "";
  const fragment = document.createDocumentFragment();

  lista.forEach((prestamo) => {
    const fila = document.createElement("tr");
    const faltante = calcFaltante(prestamo);

    const columnas = [
      { valor: prestamo.id },
      {
        valor: prestamo.nombre || "Sin nombre",
        className: faltante > 0 ? "text-alert" : "text-ok",
      },
      { valor: prestamo.telefono || "Sin telefono" },
      { valor: formatMoney(prestamo.monto) },
      { valor: formatMoney(prestamo.pagado) },
      { valor: formatMoney(prestamo.mora) },
      { valor: prestamo.estado },
    ];

    columnas.forEach((columna) => {
      const celda = document.createElement("td");
      celda.textContent = columna.valor;
      if (columna.className) {
        celda.classList.add(columna.className);
      }
      fila.appendChild(celda);
    });

    fragment.appendChild(fila);
  });

  cuerpo.appendChild(fragment);
}

function renderAgregarView() {
  rutaActual = "agregar";
  setActiveRoute("agregar");
  clearPieResizeHandler();
  actualizarUIAnalista();

  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  vista.innerHTML = `
    <section class="card">
      <h1 class="card__titulo">Nuevo prestamo</h1>
      <form id="formPrestamo" class="formulario" novalidate>
        <div class="campo">
          <label for="nombre">Nombre</label>
          <input id="nombre" name="nombre" type="text" required autocomplete="name" />
          <p class="mensaje-error" id="errorNombre" role="alert" aria-live="polite"></p>
        </div>
        <div class="campo">
          <label for="telefono">Telefono</label>
          <input id="telefono" name="telefono" type="tel" required autocomplete="tel" />
          <p class="mensaje-error" id="errorTelefono" role="alert" aria-live="polite"></p>
        </div>
        <div class="campo">
          <label for="monto">Monto</label>
          <input id="monto" name="monto" type="number" min="0.01" step="0.01" required />
          <p class="mensaje-error" id="errorMonto" role="alert" aria-live="polite"></p>
        </div>
        <div class="acciones">
          <button type="submit" class="btn btn--principal">
            Agregar prestamo
          </button>
        </div>
      </form>
    </section>
    <section class="panel">
      <div class="panel__encabezado">
        <h2 class="panel__titulo">Prestamos registrados</h2>
        <button type="button" id="btnExportar" class="btn btn--secundario">
          Exportar JSON
        </button>
      </div>
      <div class="tabla-contenedor">
        <table class="tabla">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Telefono</th>
              <th>Monto</th>
              <th>Pagado</th>
              <th>Mora</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody id="tablaPrestamos"></tbody>
        </table>
        <p id="mensajeVacioAgregar" class="tabla__vacio" aria-live="polite"></p>
      </div>
    </section>
  `;

  const formPrestamo = document.getElementById("formPrestamo");
  const botonExportar = document.getElementById("btnExportar");

  if (formPrestamo) {
    formPrestamo.addEventListener("submit", handleSubmitAgregar);
  }

  if (botonExportar) {
    botonExportar.addEventListener("click", exportarJSON);
  }

  renderTablaPrestamosAgregar(prestamos);
}

function renderLoginView() {
  rutaActual = "login";
  clearPieResizeHandler();
  setActiveRoute(null);
  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  if (window.location.hash) {
    window.location.hash = "";
  }

  vista.innerHTML = `
    <section class="login-card">
      <h1 class="login-card__titulo">Acceso para analistas</h1>
      <p class="login-card__descripcion">
        Ingresa tus credenciales para gestionar los prestamos.
      </p>
      <form id="formLogin" class="login-form" novalidate>
        <div class="login-form__campo">
          <label for="usuario">Usuario</label>
          <input id="usuario" name="usuario" type="text" autocomplete="username" required />
        </div>
        <div class="login-form__campo">
          <label for="password">Contrasena</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required />
        </div>
        <div class="login-form__acciones">
          <button type="submit" class="btn btn--principal">Ingresar</button>
          <small class="login-card__descripcion">
            Analistas registrados: ${ANALISTAS.map((a) => `${a.usuario}/${a.password}`).join(", ")}
          </small>
        </div>
      </form>
    </section>
  `;

  const formLogin = document.getElementById("formLogin");
  if (formLogin) {
    formLogin.addEventListener("submit", handleLoginSubmit);
  }
  const usuarioInput = document.getElementById("usuario");
  if (usuarioInput instanceof HTMLInputElement) {
    usuarioInput.focus();
  }
  actualizarUIAnalista();
}

function handleLoginSubmit(evento) {
  evento.preventDefault();
  const form = evento.currentTarget;
  if (!(form instanceof HTMLFormElement)) {
    return;
  }

  const usuarioInput = form.querySelector("#usuario");
  const passwordInput = form.querySelector("#password");
  if (!usuarioInput || !passwordInput) {
    return;
  }

  const usuario = usuarioInput.value.trim().toLowerCase();
  const password = passwordInput.value.trim();

  if (!usuario || !password) {
    showToast("Ingresa usuario y contrasena.", "error");
    return;
  }

  const analista = ANALISTAS.find(
    (item) => item.usuario.toLowerCase() === usuario && item.password === password
  );

  if (!analista) {
    showToast("Credenciales incorrectas.", "error");
    return;
  }

  analistaActivo = analista;
  guardarAnalistaActivo(analistaActivo);
  actualizarUIAnalista();
  showToast(`Bienvenido, ${analistaActivo.nombre}.`, "exito");

  const rutaPreferida = obtenerRutaDesdeHash();
  const destino = ROUTES.has(rutaPreferida) ? rutaPreferida : "agregar";
  navigate(destino);
}

function cerrarSesion() {
  if (!analistaActivo) {
    return;
  }
  const nombre = analistaActivo.nombre;
  analistaActivo = null;
  guardarAnalistaActivo(null);
  actualizarUIAnalista();
  showToast(`Sesion cerrada para ${nombre}.`, "info");
  renderLoginView();
}

function handleSubmitAgregar(evento) {
  evento.preventDefault();
  const formPrestamo = evento.currentTarget;
  if (!(formPrestamo instanceof HTMLFormElement)) {
    return;
  }

  limpiarErrores(formPrestamo);

  const inputNombre = formPrestamo.querySelector("#nombre");
  const inputTelefono = formPrestamo.querySelector("#telefono");
  const inputMonto = formPrestamo.querySelector("#monto");

  if (!inputNombre || !inputTelefono || !inputMonto) {
    showToast("Formulario incompleto.", "error");
    return;
  }

  const nombre = inputNombre.value.trim();
  const telefono = inputTelefono.value.trim();
  const montoValor = parseFloat(inputMonto.value);
  let esValido = true;

  if (!nombre) {
    mostrarError(inputNombre, "Ingresa un nombre valido.");
    esValido = false;
  }

  if (!telefono) {
    mostrarError(inputTelefono, "Ingresa un telefono valido.");
    esValido = false;
  }

  if (Number.isNaN(montoValor) || montoValor <= 0) {
    mostrarError(inputMonto, "El monto debe ser mayor a 0.");
    esValido = false;
  }

  if (!esValido) {
    showToast("Revisa los campos marcados en rojo.", "error");
    return;
  }

  const nuevoPrestamo = {
    id: nextId(prestamos),
    nombre,
    telefono,
    monto: Number(montoValor.toFixed(2)),
    pagado: 0,
    mora: 0,
    estado: "no completado",
  };

  prestamos.push(nuevoPrestamo);
  setPrestamos(prestamos);
  renderTablaPrestamosAgregar(prestamos);
  formPrestamo.reset();
  inputNombre.focus();
  showToast("Prestamo agregado correctamente.", "exito");
}

function searchPrestamosByNombre(termino) {
  const normalizado = termino.trim().toLowerCase();
  if (!normalizado) {
    return [];
  }

  return prestamos
    .filter((prestamo) =>
      prestamo.nombre.toLowerCase().includes(normalizado)
    )
    .sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })
    );
}

function renderBuscarView() {
  rutaActual = "buscar";
  setActiveRoute("buscar");
  clearPieResizeHandler();
  actualizarUIAnalista();

  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  vista.innerHTML = `
    <section class="search-card">
      <h1 class="search-card__titulo">Buscar prestamos</h1>
      <form id="formBuscar" class="search-bar" novalidate>
        <button type="button" id="btnIconoBuscar" class="search-bar__icon" aria-label="Buscar por nombre">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"></circle>
            <line x1="16.65" y1="16.65" x2="21" y2="21"></line>
          </svg>
        </button>
        <input
          id="buscarNombre"
          class="search-bar__input"
          type="text"
          placeholder="Buscar por nombre..."
          autocomplete="off"
        />
        <button type="submit" class="btn btn--principal search-bar__submit">Buscar</button>
      </form>
      <div id="searchStatus" class="search-status" aria-live="polite"></div>
      <div id="resultadosBusqueda" class="results"></div>
      <div id="detallePrestamo" class="detail-panel" aria-live="polite"></div>
    </section>
  `;

  const formBuscar = document.getElementById("formBuscar");
  const inputBuscar = document.getElementById("buscarNombre");
  const iconoBuscar = document.getElementById("btnIconoBuscar");

  if (inputBuscar) {
    inputBuscar.value = terminoBusqueda;
  }

  if (iconoBuscar && inputBuscar) {
    iconoBuscar.addEventListener("click", () => inputBuscar.focus());
  }

  if (formBuscar) {
    formBuscar.addEventListener("submit", (evento) => {
      evento.preventDefault();
      if (!inputBuscar) {
        return;
      }
      terminoBusqueda = inputBuscar.value.trim();
      prestamoSeleccionadoId = null;
      actualizarResultados();
    });
  }

  actualizarResultados();
}

function renderResultados(lista) {
  const contenedor = document.getElementById("resultadosBusqueda");
  const estado = document.getElementById("searchStatus");
  if (!contenedor || !estado) {
    return;
  }

  contenedor.textContent = "";

  if (!terminoBusqueda) {
    estado.textContent = "Ingresa un nombre para iniciar la busqueda.";
    renderDetalle(null);
    return;
  }

  if (!lista.length) {
    estado.textContent = `Sin resultados para "${terminoBusqueda}".`;
    const vacio = document.createElement("div");
    vacio.className = "empty-state";
    vacio.textContent = `Sin resultados para "${terminoBusqueda}".`;
    contenedor.appendChild(vacio);
    renderDetalle(null);
    return;
  }

  estado.textContent = `Mostrando ${lista.length} resultado(s) para "${terminoBusqueda}".`;

  const tabla = document.createElement("table");
  tabla.className = "results__tabla";

  const thead = document.createElement("thead");
  thead.innerHTML = `
    <tr>
      <th>Nombre</th>
      <th>Telefono</th>
      <th>Monto</th>
      <th>Mora</th>
      <th>Faltante</th>
      <th></th>
    </tr>
  `;
  tabla.appendChild(thead);

  const tbody = document.createElement("tbody");

  lista.forEach((prestamo) => {
    const fila = document.createElement("tr");
    const faltante = calcFaltante(prestamo);
    const claseNombre = faltante > 0 ? "text-alert" : "text-ok";

    fila.innerHTML = `
      <td class="${claseNombre}">${prestamo.nombre || "Sin nombre"}</td>
      <td>${prestamo.telefono || "Sin telefono"}</td>
      <td>${formatMoney(prestamo.monto)}</td>
      <td>${formatMoney(prestamo.mora)}</td>
      <td>${formatMoney(faltante)}</td>
      <td class="results__acciones">
        <button type="button" class="btn btn--secundario" data-detalle="${prestamo.id}">
          Ver detalles
        </button>
      </td>
    `;
    tbody.appendChild(fila);
  });

  tabla.appendChild(tbody);
  contenedor.appendChild(tabla);

  tabla.querySelectorAll("[data-detalle]").forEach((boton) => {
    boton.addEventListener("click", () => {
      const id = Number(boton.getAttribute("data-detalle"));
      prestamoSeleccionadoId = id;
      renderDetalle(id);
    });
  });

  if (
    !prestamoSeleccionadoId ||
    !lista.some((prestamo) => prestamo.id === prestamoSeleccionadoId)
  ) {
    prestamoSeleccionadoId = lista[0].id;
  }

  renderDetalle(prestamoSeleccionadoId);
}

function renderDetalle(id) {
  const contenedor = document.getElementById("detallePrestamo");
  if (!contenedor) {
    return;
  }

  contenedor.textContent = "";

  if (!id) {
    contenedor.innerHTML = `<div class="empty-state">Selecciona un prestamo para ver los detalles.</div>`;
    return;
  }

  const prestamo = prestamos.find((item) => item.id === id);
  if (!prestamo) {
    contenedor.innerHTML = `<div class="empty-state">No se encontro el prestamo seleccionado.</div>`;
    return;
  }

  const faltante = calcFaltante(prestamo);
  const claseNombre = faltante > 0 ? "text-alert" : "text-ok";

  contenedor.innerHTML = `
    <h2 class="detail-panel__titulo ${claseNombre}">${prestamo.nombre || "Sin nombre"}</h2>
    <p class="detail-panel__subtitulo">ID prestamo: ${prestamo.id}</p>
    <div class="detail-panel__resumen">
      <div class="resumen-item">
        <span class="resumen-item__label">Monto total</span>
        <span class="resumen-item__valor">${formatMoney(prestamo.monto)}</span>
      </div>
      <div class="resumen-item">
        <span class="resumen-item__label">Pagado a la fecha</span>
        <span class="resumen-item__valor">${formatMoney(prestamo.pagado)}</span>
      </div>
      <div class="resumen-item">
        <span class="resumen-item__label">Faltante</span>
        <span class="resumen-item__valor">${formatMoney(faltante)}</span>
      </div>
      <div class="resumen-item">
        <span class="resumen-item__label">Mora</span>
        <span class="resumen-item__valor">${formatMoney(prestamo.mora)}</span>
      </div>
      <div class="resumen-item">
        <span class="resumen-item__label">Estado</span>
        <span class="resumen-item__valor">${prestamo.estado}</span>
      </div>
    </div>
  `;

  const form = document.createElement("form");
  form.className = "detail-panel__form";
  form.innerHTML = `
    <label for="montoPago" class="sr-only">Pago en quetzales</label>
    <input
      id="montoPago"
      name="montoPago"
      type="number"
      min="0.01"
      step="0.01"
      placeholder="Pago en quetzales"
      required
    />
    <button type="submit" class="btn btn--principal">Registrar pago</button>
  `;
  contenedor.appendChild(form);

  form.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const inputPago = form.querySelector("#montoPago");
    if (!inputPago) {
      return;
    }
    const montoPago = parseFloat(inputPago.value);
    registrarPago(prestamo.id, montoPago, inputPago);
  });
}

function registrarPago(id, montoPago, inputPago) {
  const prestamo = prestamos.find((item) => item.id === id);
  if (!prestamo) {
    showToast("No se encontro el prestamo seleccionado.", "error");
    return;
  }

  if (Number.isNaN(montoPago) || montoPago <= 0) {
    showToast("Ingresa un monto de pago valido.", "error");
    return;
  }

  const faltanteActual = calcFaltante(prestamo);
  if (faltanteActual <= 0) {
    showToast("Este prestamo ya esta completado.", "info");
    return;
  }

  let pagoAplicado = Number(montoPago.toFixed(2));
  if (pagoAplicado > faltanteActual) {
    pagoAplicado = Number(faltanteActual.toFixed(2));
    showToast(
      "El pago excede el faltante, se ajusto automaticamente.",
      "info"
    );
  }

  prestamo.pagado = Number((prestamo.pagado + pagoAplicado).toFixed(2));
  if (prestamo.pagado > prestamo.monto) {
    prestamo.pagado = prestamo.monto;
  }

  const faltanteRestante = calcFaltante(prestamo);
  prestamo.estado = faltanteRestante <= 0 ? "completado" : "no completado";

  setPrestamos(prestamos);

  if (inputPago) {
    inputPago.value = "";
    inputPago.focus();
  }

  showToast("Pago registrado.", "exito");
  actualizarResultados();

  if (rutaActual === "agregar") {
    renderTablaPrestamosAgregar(prestamos);
  }
}

function computeStats(lista) {
  if (!lista.length) {
    return {
      totalFaltante: 0,
      countVerde: 0,
      countRojo: 0,
      pctVerde: 50.0,
      pctRojo: 50.0,
      countFaltanteCero: 0,
      countFaltanteMayor: 0,
    };
  }

  let totalFaltante = 0;
  let countVerde = 0;
  let countRojo = 0;
  let countFaltanteCero = 0;
  let countFaltanteMayor = 0;

  lista.forEach((prestamo) => {
    const faltante = calcFaltante(prestamo);
    totalFaltante += faltante;
    if (faltante > 0) {
      countFaltanteMayor += 1;
    } else {
      countFaltanteCero += 1;
    }
    if (Number(prestamo.mora) > 0) {
      countRojo += 1;
    } else {
      countVerde += 1;
    }
  });

  const totalRegistros = Math.max(countVerde + countRojo, 1);
  const pctVerde = (countVerde / totalRegistros) * 100;
  const pctRojo = (countRojo / totalRegistros) * 100;

  return {
    totalFaltante: Number(totalFaltante.toFixed(2)),
    countVerde,
    countRojo,
    pctVerde,
    pctRojo,
    countFaltanteCero,
    countFaltanteMayor,
  };
}

function renderPieChart(canvas, pctVerde, pctRojo) {
  if (!canvas) {
    return;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const dpr = window.devicePixelRatio || 1;

  const render = () => {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    if (typeof ctx.resetTransform === "function") {
      ctx.resetTransform();
    } else {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.scale(dpr, dpr);

    const estilos = getComputedStyle(document.documentElement);
    const colorVerde = estilos.getPropertyValue("--ok").trim() || "#16a34a";
    const colorRojo = estilos.getPropertyValue("--alert").trim() || "#dc2626";

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.max(Math.min(width, height) / 2 - 6, 10);

    ctx.clearRect(0, 0, width, height);

    const verdeClamp = Math.max(Math.min(pctVerde, 100), 0);
    const rojoClamp = Math.max(Math.min(pctRojo, 100), 0);
    const total = verdeClamp + rojoClamp || 100;
    const verdeAngle = (verdeClamp / total) * Math.PI * 2;
    const rojoAngle = Math.PI * 2 - verdeAngle;

    let startAngle = -Math.PI / 2;

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + verdeAngle);
    ctx.closePath();
    ctx.fillStyle = colorVerde;
    ctx.fill();

    startAngle += verdeAngle;

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, startAngle, startAngle + rojoAngle);
    ctx.closePath();
    ctx.fillStyle = colorRojo;
    ctx.fill();

    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.08)";
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  };

  render();
}

function renderEstadisticaView() {
  rutaActual = "estadistica";
  setActiveRoute("estadistica");
  clearPieResizeHandler();
  actualizarUIAnalista();

  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  const datos = getPrestamos().map((item, index) =>
    normalizePrestamo(item, index)
  );
  prestamos = datos;
  setPrestamos(prestamos);

  const stats = computeStats(prestamos);
  const hasData = prestamos.length > 0;

  vista.innerHTML = `
    <section class="stats-card">
      <h1 class="stats-card__titulo">Estadistica</h1>
      <div class="stats-grid">
        <div>
          <p class="stats-total">${formatMoney(stats.totalFaltante)}</p>
          <p class="stats-sub">
            Total faltante<br />
            <span class="text-alert">Con mora: ${stats.countRojo}</span><br />
            <span class="text-ok">Al dia: ${stats.countVerde}</span>
          </p>
          <div class="stats-mini-grid">
            <div class="stats-mini-card">
              <span class="stats-mini-card__label">Prestamos con faltante = 0</span>
              <span class="stats-mini-card__value">${stats.countFaltanteCero}</span>
            </div>
            <div class="stats-mini-card">
              <span class="stats-mini-card__label">Prestamos con faltante &gt; 0</span>
              <span class="stats-mini-card__value">${stats.countFaltanteMayor}</span>
            </div>
          </div>
        </div>
        <div class="pie-wrap">
          <canvas id="statsPie" class="pie-canvas" role="img" aria-label="Distribucion de mora"></canvas>
          <p class="pie-legend">Verde: ${percent(stats.pctVerde)} &bull; Rojo: ${percent(stats.pctRojo)}</p>
          ${hasData ? "" : '<p class="stats-sub">Sin datos</p>'}
        </div>
      </div>
      <table class="legend-table">
        <thead>
          <tr>
            <th>Color</th>
            <th>Descripcion</th>
            <th>Conteo</th>
            <th>Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><span class="legend-swatch legend-swatch--ok"></span> Verde</td>
            <td>Al dia (sin mora)</td>
            <td>${stats.countVerde}</td>
            <td>${percent(stats.pctVerde)}</td>
          </tr>
          <tr>
            <td><span class="legend-swatch legend-swatch--alert"></span> Rojo</td>
            <td>Con mora</td>
            <td>${stats.countRojo}</td>
            <td>${percent(stats.pctRojo)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  `;

  const canvas = document.getElementById("statsPie");
  if (canvas) {
    requestAnimationFrame(() => {
      renderPieChart(canvas, stats.pctVerde, stats.pctRojo);
    });
    pieResizeHandler = () => {
      renderPieChart(canvas, stats.pctVerde, stats.pctRojo);
    };
    window.addEventListener("resize", pieResizeHandler);
  }
}

function actualizarResultados() {
  resultadosBusqueda = terminoBusqueda
    ? searchPrestamosByNombre(terminoBusqueda)
    : [];
  renderResultados(resultadosBusqueda);
}

function setActiveRoute(route) {
  const botones = document.querySelectorAll(".nav-item");
  botones.forEach((boton) => {
    boton.classList.remove("nav-item--active");
    if (boton.dataset.route === route) {
      boton.classList.add("nav-item--active");
    }
  });
}

function obtenerRutaDesdeHash() {
  const hash = window.location.hash.replace("#", "");
  if (ROUTES.has(hash)) {
    return hash;
  }
  return "agregar";
}

function navigate(route, opciones = {}) {
  const destino = ROUTES.has(route) ? route : "agregar";
  if (!analistaActivo) {
    renderLoginView();
    return;
  }
  if (!opciones.skipHash) {
    const hashActual = window.location.hash.replace("#", "");
    if (hashActual !== destino) {
      window.location.hash = destino;
    }
  }

  if (destino === rutaActual && opciones.skipRender) {
    return;
  }

  if (destino === "agregar") {
    renderAgregarView();
  } else if (destino === "buscar") {
    renderBuscarView();
  } else if (destino === "estadistica") {
    renderEstadisticaView();
  }
}

function configurarNavegacion() {
  document.querySelectorAll(".nav-item").forEach((boton) => {
    const route = boton.dataset.route;
    if (!ROUTES.has(route)) {
      return;
    }
    boton.addEventListener("click", () => navigate(route));
  });

  window.addEventListener("hashchange", () => {
    const rutaHash = obtenerRutaDesdeHash();
    rutaActual = rutaHash;
    navigate(rutaHash, { skipHash: true });
  });
}

function inicializarDatos() {
  const datos = getPrestamos();
  prestamos = datos.map((item, index) => normalizePrestamo(item, index));
  ensureDemoPrestamo();
  setPrestamos(prestamos);
}

document.addEventListener("DOMContentLoaded", () => {
  inicializarDatos();
  configurarNavegacion();
  const btnLogout = document.getElementById("btnLogout");
  if (btnLogout) {
    btnLogout.addEventListener("click", cerrarSesion);
  }
  restaurarAnalista();

  if (!analistaActivo) {
    renderLoginView();
    return;
  }

  const rutaInicial = obtenerRutaDesdeHash();
  rutaActual = rutaInicial;
  navigate(rutaInicial, { skipHash: true });
});
