const STORAGE_KEY = "prestamos";
const ROUTES = new Set(["agregar", "buscar", "estadistica"]);

let prestamos = [];
let rutaActual = "agregar";
let terminoBusqueda = "";
let resultadosBusqueda = [];
let prestamoSeleccionadoId = null;
let toastTimeoutId;

function getPrestamos() {
  try {
    const datos = localStorage.getItem(STORAGE_KEY);
    if (!datos) {
      return [];
    }
    const parsed = JSON.parse(datos);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("No se pudo leer la información de localStorage", error);
    showToast("No se pudo leer la información guardada.", "error");
    return [];
  }
}

function setPrestamos(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
  } catch (error) {
    console.error("No se pudo guardar la información en localStorage", error);
    showToast("No se pudo guardar la información.", "error");
  }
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
    showToast("No hay información para exportar.", "error");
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
    mensajeVacio.textContent = "No hay préstamos registrados todavía.";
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
      { valor: prestamo.telefono || "Sin teléfono" },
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

  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  vista.innerHTML = `
    <section class="card">
      <h1 class="card__titulo">Nuevo préstamo</h1>
      <form id="formPrestamo" class="formulario" novalidate>
        <div class="campo">
          <label for="nombre">Nombre</label>
          <input id="nombre" name="nombre" type="text" required autocomplete="name" />
          <p class="mensaje-error" id="errorNombre" role="alert" aria-live="polite"></p>
        </div>
        <div class="campo">
          <label for="telefono">Teléfono</label>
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
            Agregar préstamo
          </button>
        </div>
      </form>
    </section>
    <section class="panel">
      <div class="panel__encabezado">
        <h2 class="panel__titulo">Préstamos registrados</h2>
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
              <th>Teléfono</th>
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
    formPrestamo.addEventListener("submit", (evento) => {
      evento.preventDefault();

      prestamos = getPrestamos();

      const formPrestamo = evento.currentTarget;
      if (!(formPrestamo instanceof HTMLFormElement)) return;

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
        mostrarError(inputNombre, "Ingresa un nombre válido.");
        esValido = false;
      }

      if (!telefono) {
        mostrarError(inputTelefono, "Ingresa un teléfono válido.");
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

      showToast("Préstamo agregado correctamente.", "exito");
    });
  }

  if (botonExportar) {
    botonExportar.addEventListener("click", exportarJSON);
  }

  prestamos = getPrestamos();
  renderTablaPrestamosAgregar(prestamos);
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
    mostrarError(inputNombre, "Ingresa un nombre válido.");
    esValido = false;
  }

  if (!telefono) {
    mostrarError(inputTelefono, "Ingresa un teléfono válido.");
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
  showToast("Préstamo agregado correctamente.", "exito");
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

  const vista = document.getElementById("vista");
  if (!vista) {
    return;
  }

  vista.innerHTML = `
    <section class="search-card">
      <h1 class="search-card__titulo">Buscar préstamos</h1>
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
    estado.textContent = "Ingresa un nombre para iniciar la búsqueda.";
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
      <th>Teléfono</th>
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
      <td>${prestamo.telefono || "Sin teléfono"}</td>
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
    contenedor.innerHTML = `<div class="empty-state">Selecciona un préstamo para ver los detalles.</div>`;
    return;
  }

  const prestamo = prestamos.find((item) => item.id === id);
  if (!prestamo) {
    contenedor.innerHTML = `<div class="empty-state">No se encontró el préstamo seleccionado.</div>`;
    return;
  }

  const faltante = calcFaltante(prestamo);
  const claseNombre = faltante > 0 ? "text-alert" : "text-ok";

  contenedor.innerHTML = `
    <h2 class="detail-panel__titulo ${claseNombre}">${prestamo.nombre || "Sin nombre"}</h2>
    <p class="detail-panel__subtitulo">ID préstamo: ${prestamo.id}</p>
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
    showToast("No se encontró el préstamo seleccionado.", "error");
    return;
  }

  if (Number.isNaN(montoPago) || montoPago <= 0) {
    showToast("Ingresa un monto de pago válido.", "error");
    return;
  }

  const faltanteActual = calcFaltante(prestamo);
  if (faltanteActual <= 0) {
    showToast("Este préstamo ya está completado.", "info");
    return;
  }

  let pagoAplicado = Number(montoPago.toFixed(2));
  if (pagoAplicado > faltanteActual) {
    pagoAplicado = Number(faltanteActual.toFixed(2));
    showToast(
      "El pago excede el faltante, se ajustó automáticamente.",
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

  if (!opciones.skipHash) {
    const hashActual = window.location.hash.replace("#", "");
    if (hashActual !== destino) {
      window.location.hash = destino;
    }
  }

  if (destino === rutaActual && opciones.skipRender) {
    return;
  }

  rutaActual = destino;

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
  setPrestamos(prestamos);

  // 👇 Solo para demo: agrega uno con mora si no existe ninguno
  if (!prestamos.some(p => p.mora > 0)) {
    prestamos.push({
      id: nextId(prestamos),
      nombre: "Carlos Mora",
      telefono: "5555-1234",
      monto: 2000,
      pagado: 1500,
      mora: 120,
      estado: "no completado"
    });
    setPrestamos(prestamos);
  }
}

function renderEstadisticaView() {
  rutaActual = "estadistica";
  setActiveRoute("estadistica");

  const vista = document.getElementById("vista");
  if (!vista) return;

  const prestamos = getPrestamos();

  if (!prestamos.length) {
    vista.innerHTML = `
      <section class="panel">
        <h1 class="panel__titulo">Estadísticas</h1>
        <p style="text-align:center; color:#777;">No hay préstamos registrados todavía.</p>
      </section>`;
    return;
  }

  const totalPrestamos = prestamos.length;
  const totalMonto = prestamos.reduce((s, p) => s + (p.monto || 0), 0);
  const totalPagado = prestamos.reduce((s, p) => s + (p.pagado || 0), 0);
  const faltante = prestamos.reduce((s, p) => s + (p.monto - p.pagado), 0);
  const conMora = prestamos.filter(p => p.mora > 0).length;
  const alDia = totalPrestamos - conMora;

  const porcentajeMora = ((conMora / totalPrestamos) * 100).toFixed(1);
  const porcentajeAlDia = ((alDia / totalPrestamos) * 100).toFixed(1);

  vista.innerHTML = `
    <section class="panel">
      <h1 class="panel__titulo">Estadística</h1>
      <div class="estadistica-resumen">
        <h2 class="estad-total">${formatMoney(faltante)}</h2>
        <p><strong>Total faltante</strong></p>
        <p><span style="color:#e74c3c;">Con mora:</span> ${conMora}</p>
        <p><span style="color:#27ae60;">Al día:</span> ${alDia}</p>
      </div>

      <div class="estadistica-contenido">
        <div class="estadistica-detalles">
          <div class="estad-card">
            <h3>Préstamos con faltante = 0</h3>
            <p>${prestamos.filter(p => calcFaltante(p) === 0).length}</p>
          </div>
          <div class="estad-card">
            <h3>Préstamos con faltante > 0</h3>
            <p>${prestamos.filter(p => calcFaltante(p) > 0).length}</p>
          </div>
        </div>

        <div class="grafico-container">
          <canvas id="graficoMora" width="250" height="250"></canvas>
          <p>Verde: ${porcentajeAlDia}% — Rojo: ${porcentajeMora}%</p>
        </div>
      </div>

      <table class="tabla">
        <thead>
          <tr>
            <th>Color</th>
            <th>Descripción</th>
            <th>Conteo</th>
            <th>Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>🟢</td>
            <td>Al día (sin mora)</td>
            <td>${alDia}</td>
            <td>${porcentajeAlDia}%</td>
          </tr>
          <tr>
            <td>🔴</td>
            <td>Con mora</td>
            <td>${conMora}</td>
            <td>${porcentajeMora}%</td>
          </tr>
        </tbody>
      </table>
    </section>
  `;

  // 🎨 Generar gráfico circular con Canvas API (sin dependencias)
  const canvas = document.getElementById("graficoMora");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    const total = alDia + conMora;
    const alDiaAng = (alDia / total) * 2 * Math.PI;
    const conMoraAng = (conMora / total) * 2 * Math.PI;

    // Verde (al día)
    ctx.beginPath();
    ctx.moveTo(125, 125);
    ctx.arc(125, 125, 100, 0, alDiaAng);
    ctx.closePath();
    ctx.fillStyle = "#27ae60";
    ctx.fill();

    // Rojo (mora)
    ctx.beginPath();
    ctx.moveTo(125, 125);
    ctx.arc(125, 125, 100, alDiaAng, alDiaAng + conMoraAng);
    ctx.closePath();
    ctx.fillStyle = "#e74c3c";
    ctx.fill();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  inicializarDatos();
  configurarNavegacion();

  const rutaInicial = obtenerRutaDesdeHash();
  rutaActual = rutaInicial;
  navigate(rutaInicial, { skipHash: true });

  const userInfo = document.getElementById("userInfo");
  const userActivo = JSON.parse(localStorage.getItem("usuarioActivo"));
  const logoutBtn = document.getElementById("logoutBtn");
  const badge = document.getElementById("analistaBadge");
  const btnEstadistica = document.getElementById("btnEstadistica");

  if (userActivo && userInfo) {
    userInfo.querySelector("#userRole").innerHTML = 
      `👋 Bienvenid@, <strong>${userActivo.usuario}</strong> (${userActivo.rol})`;

    if (userActivo.rol && userActivo.rol.toLowerCase() === "analista") {
      if (badge) {
        badge.textContent = "📊 Modo Analista — Acceso a estadísticas habilitado";
      }
      if (btnEstadistica) {
        btnEstadistica.disabled = false;
        btnEstadistica.classList.remove("nav-item--disabled");
      }
    } else {
      if (badge) badge.textContent = "";
      if (btnEstadistica) {
        btnEstadistica.disabled = true;
        btnEstadistica.classList.add("nav-item--disabled");
      }
    }
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      localStorage.removeItem("usuarioActivo");
      window.location.href = "login.html";
    });
  }
});