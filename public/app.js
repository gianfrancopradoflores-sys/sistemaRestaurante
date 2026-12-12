const token = localStorage.getItem("token");
const role = localStorage.getItem("role");
const username = localStorage.getItem("username");

if (!token || !["mozo", "cocinero"].includes(role)) {
    location.href = "login.html";
}

function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    location.href = "login.html";
}

// Conexión Socket.IO
const socket = io({
    auth: {
        token
    }
});

socket.on("connect", () => {
    console.log("Conectado en tiempo real");
});

socket.on("connect_error", (error) => {
    console.error("Error de conexión:", error.message);
});

socket.on("disconnect", () => {
    console.log("Desconectado del servidor");
});

// Función para realizar peticiones HTTP
async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Error del servidor");
    }

    return data;
}

// Crear elementos sin insertar HTML externo
function createElement(tag, className, value) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (value !== undefined) {
        element.textContent = value;
    }

    return element;
}

// =====================================
// FUNCIONES DEL MOZO
// =====================================

async function createOrder() {
    const table = Number(
        document.getElementById("table").value
    );

    const checkboxes = document.querySelectorAll(
        'input[type="checkbox"]:checked'
    );

    const quantities = [
        document.getElementById("qty1"),
        document.getElementById("qty2"),
        document.getElementById("qty3")
    ];

    const items = [];

    checkboxes.forEach((checkbox) => {
        const index = [
            "Hamburguesa",
            "Ensalada César",
            "Refresco"
        ].indexOf(checkbox.value);

        items.push({
            name: checkbox.value,
            quantity: Number(quantities[index].value)
        });
    });

    if (items.length === 0) {
        Swal.fire({
            icon: "error",
            title: "¡Oops!",
            text: "Selecciona al menos un plato",
        });
        return;
    }

    try {
        await api("/api/orders", {
            method: "POST",
            body: JSON.stringify({
                table,
                items
            })
        });

        document.getElementById("message").textContent =
            "¡Pedido enviado correctamente!";

        checkboxes.forEach(box => {
            box.checked = false;
        });

        await loadOrders();

    } catch (error) {
        Swal.fire({
        icon: "error",
        title: "¡Oops!",
        text: error.message
    });
    }
}

// Mostrar pedidos del mozo
async function loadOrders() {
    const container = document.getElementById("orders");

    if (!container) return;

    try {
        const orders = await api("/api/orders");

        container.replaceChildren();

        orders.forEach(order => {
            const card = createElement("div", "order-card");

            card.append(
                createElement("h3", "", `Mesa ${order.table}`),
                createElement(
                    "p",
                    "",
                    order.items.map(
                        item => `${item.name} x${item.quantity}`
                    ).join(", ")
                ),
                createElement("strong", "", order.status)
            );

            container.appendChild(card);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}

// =====================================
// FUNCIONES DEL COCINERO
// =====================================

async function loadKitchenOrders() {
    const container = document.getElementById("orders");

    if (!container) return;

    try {
        const orders = await api("/api/orders");

        container.replaceChildren();

        orders.forEach(order => {
            renderKitchenOrder(order, container);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}


function renderKitchenOrder(order, container) {
    const card = createElement("div", "order-card");

    card.append(
        createElement("h2", "", `Mesa ${order.table}`),
        createElement(
            "p",
            "",
            order.items.map(
                item => `${item.name} x${item.quantity}`
            ).join(", ")
        ),
        createElement(
            "p",
            "",
            `Mozo: ${order.waiter.username}`
        ),
        createElement(
            "strong",
            "status",
            order.status
        )
    );

    // Verificar si el pedido ya tiene cocinero asignado
    if (order.assignedCooker) {

        const assignedUsername = order.assignedCooker.username;

        card.appendChild(
            createElement(
                "p",
                "",
                `Cocinero asignado: ${assignedUsername}`
            )
        );

        // Si pertenece al cocinero actual
        if (assignedUsername === username) {

            card.appendChild(
                createElement(
                    "p",
                    "notification",
                    "Este pedido está asignado a ti."
                )
            );

            if (order.status === "En preparación") {
                addStatusButton(
                    card,
                    order._id,
                    "Listo para servir"
                );
            }

        } else {

            // Pedido asignado a otro cocinero
            card.appendChild(
                createElement(
                    "p",
                    "notification",
                    "Este pedido ha sido asignado a otro cocinero."
                )
            );
        }

    } else if (order.status === "Pendiente") {

        // Pedido disponible para reclamar
        const button = createElement(
            "button",
            "",
            "Aceptar pedido"
        );

        button.addEventListener("click", async () => {
            button.disabled = true;

            try {
                await api(`/api/orders/${order._id}/claim`, {
                    method: "PATCH"
                });

                await loadKitchenOrders();

            } catch (error) {
                alert(error.message);
                await loadKitchenOrders();
            }
        });

        card.appendChild(button);
    }

    container.appendChild(card);
}


function addStatusButton(card, id, status) {
    const button = createElement(
        "button",
        "",
        status === "En preparación"
            ? "Aceptar pedido"
            : "Marcar como listo"
    );

    button.addEventListener("click", async () => {
        button.disabled = true;

        try {
            await api(`/api/orders/${id}/status`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });

            await loadKitchenOrders();

        } catch (error) {
            alert(error.message);
            button.disabled = false;
        }
    });

    card.appendChild(button);
}

// =====================================
// EVENTOS EN TIEMPO REAL
// =====================================

// Nuevo pedido recibido en cocina
socket.on("order:new", (order) => {
    if (role === "cocinero") {
        loadKitchenOrders();
        console.log("Nuevo pedido recibido:", order);
    }
});

// Cambio de estado recibido por ambos roles
socket.on("order:updated", (order) => {

    if (role === "cocinero") {
        loadKitchenOrders();
    }

    if (role === "mozo") {
        loadOrders();

        if (order.status === "Listo para servir") {
            const notification = createElement(
                "p",
                "notification",
                `¡La Mesa ${order.table} tiene un pedido listo para servir!`
            );

            document.getElementById("notifications")
                .prepend(notification);

            Swal.fire({
                title: `¡Pedido listo para servir!`,
                text: `Mesa ${order.table}`,
                icon: "success",
                draggable: true,
                confirmButtonText: "Entendido"
            });
        }
    }
});

// Cargar información inicial
if (role === "mozo") {
    loadOrders();
}

if (role === "cocinero") {
    loadKitchenOrders();
}