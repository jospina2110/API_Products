(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  const themeToggle = $("#theme-toggle");
  const form = $("#product-form");
  const formErrors = $("#form-errors");
  const submitBtn = $("#submit-btn");
  const refreshBtn = $("#refresh-btn");
  const tbody = $("#products-body");
  const emptyState = $("#empty-state");
  const loading = $("#loading");
  const toast = $("#toast");
  const dialog = $("#detail-dialog");
  const detailBody = $("#detail-body");
  const detailTitle = $("#detail-title");
  const closeDialogBtn = $("#close-dialog");

  const moneyFmt = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });

  let armedDeleteBtn = null;

  /* ---------- Tema ---------- */

  function applyThemeIcon() {
    const isDark = document.documentElement.dataset.theme === "dark";
    themeToggle.querySelector(".theme-icon").textContent = isDark ? "☀️" : "🌙";
  }

  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    applyThemeIcon();
  });

  applyThemeIcon();

  /* ---------- Utilidades ---------- */

  function esc(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  let toastTimer;
  function showToast(message, type) {
    toast.textContent = message;
    toast.className = type === "error" ? "error show" : "show";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast.className = ""), 2800);
  }

  async function api(path, options) {
    const res = await fetch(path, options && { ...options });
    let data = null;
    try { data = await res.json(); } catch (_) { /* sin cuerpo */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function stockBadge(stock) {
    if (stock === 0) return '<span class="badge stock-zero">Agotado</span>';
    if (stock <= 5) return `<span class="badge stock-low">${stock}</span>`;
    return `<span class="badge stock-ok">${stock}</span>`;
  }

  function formatDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
  }

  /* ---------- Listado ---------- */

  async function loadProducts() {
    loading.hidden = false;
    emptyState.hidden = true;
    tbody.innerHTML = "";

    try {
      const products = await api("/products");

      tbody.innerHTML = products.map((p) => `
        <tr data-id="${esc(p.id)}">
          <td><strong>${esc(p.nombre)}</strong></td>
          <td><span class="badge">${esc(p.categoria)}</span></td>
          <td class="num">${moneyFmt.format(p.precio)}</td>
          <td class="num">${stockBadge(p.stock)}</td>
          <td class="num">
            <div class="cell-actions">
              <button class="btn small view" data-action="view">Ver</button>
              <button class="btn small delete" data-action="delete">Eliminar</button>
            </div>
          </td>
        </tr>
      `).join("");

      emptyState.hidden = products.length > 0;
      renderStats(products);
    } catch (err) {
      showToast(`No se pudieron cargar los productos: ${err.message}`, "error");
    } finally {
      loading.hidden = true;
    }
  }

  function renderStats(products) {
    $("#stat-total").textContent = products.length;
    $("#stat-stock").textContent = products.reduce((acc, p) => acc + (p.stock || 0), 0);
    const totalValue = products.reduce((acc, p) => acc + p.precio * (p.stock || 0), 0);
    $("#stat-value").textContent = moneyFmt.format(totalValue);
  }

  /* ---------- Crear ---------- */

  function validate(data) {
    const errors = [];
    if (!data.nombre || !data.nombre.trim()) errors.push("'nombre' es obligatorio.");
    if (data.precio === "" || isNaN(data.precio) || Number(data.precio) < 0)
      errors.push("'precio' debe ser un número mayor o igual a 0.");
    if (data.stock !== "" && (!Number.isInteger(Number(data.stock)) || Number(data.stock) < 0))
      errors.push("'stock' debe ser un entero mayor o igual a 0.");
    if (!data.categoria || !data.categoria.trim()) errors.push("'categoria' es obligatoria.");
    return errors;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fd = new FormData(form);
    const raw = Object.fromEntries(fd.entries());
    const errors = validate(raw);

    formErrors.hidden = true;

    if (errors.length > 0) {
      formErrors.innerHTML = errors.map((er) => `<li>${esc(er)}</li>`).join("");
      formErrors.hidden = false;
      return;
    }

    const payload = {
      nombre: raw.nombre.trim(),
      precio: Number(raw.precio),
      categoria: raw.categoria.trim(),
    };
    if (raw.stock !== "") payload.stock = Number(raw.stock);

    submitBtn.disabled = true;
    submitBtn.textContent = "Agregando…";

    try {
      await api("/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      form.reset();
      showToast(`Producto "${payload.nombre}" agregado ✔`);
      await loadProducts();
    } catch (err) {
      if (err.status === 400 && err.data && Array.isArray(err.data.errores)) {
        formErrors.innerHTML = err.data.errores.map((er) => `<li>${esc(er)}</li>`).join("");
        formErrors.hidden = false;
      }
      showToast(`Error al crear el producto: ${err.message}`, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Agregar producto";
    }
  });

  /* ---------- Ver / Eliminar ---------- */

  function disarmDelete() {
    if (armedDeleteBtn) {
      armedDeleteBtn.textContent = "Eliminar";
      armedDeleteBtn.classList.remove("armed");
      armedDeleteBtn = null;
    }
  }

  document.addEventListener("click", (e) => {
    if (armedDeleteBtn && !armedDeleteBtn.contains(e.target)) disarmDelete();
  });

  tbody.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const row = btn.closest("tr");
    const id = row.dataset.id;
    const nombre = row.querySelector("strong").textContent;

    if (btn.dataset.action === "view") {
      disarmDelete();
      try {
        const p = await api(`/products/${id}`);
        detailTitle.textContent = p.nombre;
        detailBody.innerHTML = `
          <dt>ID</dt><dd><code>${esc(p.id)}</code></dd>
          <dt>Nombre</dt><dd>${esc(p.nombre)}</dd>
          <dt>Precio</dt><dd>${moneyFmt.format(p.precio)}</dd>
          <dt>Stock</dt><dd>${p.stock}</dd>
          <dt>Categoría</dt><dd><span class="badge">${esc(p.categoria)}</span></dd>
          <dt>Creado</dt><dd>${formatDate(p.createdAt)}</dd>
          <dt>Actualizado</dt><dd>${formatDate(p.updatedAt)}</dd>
        `;
        dialog.showModal();
      } catch (err) {
        showToast(`Error al obtener el producto: ${err.message}`, "error");
      }
      return;
    }

    if (btn.dataset.action === "delete") {
      if (armedDeleteBtn !== btn) {
        disarmDelete();
        armedDeleteBtn = btn;
        btn.textContent = "¿Seguro?";
        btn.classList.add("armed");
        return;
      }

      disarmDelete();
      try {
        await api(`/products/${id}`, { method: "DELETE" });
        showToast(`Producto "${nombre}" eliminado 🗑`);
        await loadProducts();
      } catch (err) {
        showToast(`Error al eliminar: ${err.message}`, "error");
      }
    }
  });

  /* ---------- Otros ---------- */

  refreshBtn.addEventListener("click", () => {
    disarmDelete();
    loadProducts();
  });

  closeDialogBtn.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  loadProducts();
})();
