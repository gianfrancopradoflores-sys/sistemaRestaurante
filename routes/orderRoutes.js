
const express = require("express");
const Order = require("../models/Order");
const { auth, onlyRole } = require("../middleware/auth");

module.exports = (io) => {
    const router = express.Router();

    // CREAR PEDIDO (SOLO MOZO)
    router.post("/", auth, onlyRole("mozo"), async (req, res) => {
        try {
            const { table, items } = req.body;

            if (
                !Number.isInteger(table) ||
                table < 1 ||
                table > 20 ||
                !Array.isArray(items) ||
                items.length === 0 ||
                items.length > 20
            ) {
                return res.status(400).json({
                    error: "Datos del pedido inválidos"
                });
            }

            const validNames = [
                "Hamburguesa",
                "Ensalada César",
                "Refresco"
            ];

            for (const item of items) {
                if (
                    !validNames.includes(item.name) ||
                    !Number.isInteger(item.quantity) ||
                    item.quantity < 1 ||
                    item.quantity > 50
                ) {
                    return res.status(400).json({
                        error: "Plato o cantidad inválidos"
                    });
                }
            }

            const order = await Order.create({
                table,
                items,
                waiter: req.user._id,
                status: "Pendiente"
            });

            const populatedOrder = await Order.findById(order._id)
                .populate("waiter", "username");

            io.to("kitchen").emit("order:new", populatedOrder);

            res.status(201).json(populatedOrder);

        } catch (error) {
            res.status(500).json({
                error: "No se pudo crear el pedido"
            });
        }
    });

    // CONSULTAR PEDIDOS
    router.get("/", auth, async (req, res) => {
        try {
            const filter = req.user.role === "mozo"
                ? { waiter: req.user._id }
                : {};

            const orders = await Order.find(filter)
                .populate("waiter", "username")
                .populate("assignedCooker", "username")
                .sort({ createdAt: -1 });

            res.json(orders);

        } catch (error) {
            res.status(500).json({
                error: "Error al consultar pedidos"
            });
        }
    });

    // RECLAMAR PEDIDO (SOLO COCINERO)
    router.patch("/:id/claim", auth, onlyRole("cocinero"), async (req, res) => {
        try {
            const order = await Order.findOneAndUpdate(
                {
                    _id: req.params.id,
                    status: "Pendiente",
                    assignedCooker: null
                },
                {
                    $set: {
                        assignedCooker: req.user._id,
                        status: "En preparación"
                    }
                },
                {
                    returnDocument: "after",
                    runValidators: true
                }
            );

            if (!order) {
                const existingOrder = await Order.findById(req.params.id);

                if (!existingOrder) {
                    return res.status(404).json({
                        error: "Pedido no encontrado"
                    });
                }

                if (existingOrder.assignedCooker) {
                    return res.status(409).json({
                        error: "Este pedido ya fue asignado a otro cocinero"
                    });
                }

                return res.status(409).json({
                    error: "Este pedido ya no está disponible"
                });
            }

            const populatedOrder = await Order.findById(order._id)
                .populate("waiter", "username")
                .populate("assignedCooker", "username");

            io.to("kitchen").emit("order:updated", populatedOrder);

            io.to(`waiter:${order.waiter}`).emit(
                "order:updated",
                populatedOrder
            );

            res.json(populatedOrder);

        } catch (error) {
            console.error("Error al asignar pedido:", error);

            res.status(500).json({
                error: "No se pudo asignar el pedido"
            });
        }
    });

    // ACTUALIZAR ESTADO (SOLO COCINERO)
    router.patch("/:id/status", auth, onlyRole("cocinero"), async (req, res) => {
        try {
            const { status } = req.body;

            const validStatuses = [
                "En preparación",
                "Listo para servir"
            ];

            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    error: "Estado inválido"
                });
            }

            const order = await Order.findById(req.params.id);

            if (!order) {
                return res.status(404).json({
                    error: "Pedido no encontrado"
                });
            }

            // Verificar que el pedido pertenezca al cocinero
            if (
                !order.assignedCooker ||
                order.assignedCooker.toString() !== req.user._id.toString()
            ) {
                return res.status(403).json({
                    error: "No puedes modificar un pedido que no te pertenece"
                });
            }

            const allowedTransitions = {
                "Pendiente": ["En preparación"],
                "En preparación": ["Listo para servir"]
            };

            if (!allowedTransitions[order.status]?.includes(status)) {
                return res.status(400).json({
                    error: "Cambio de estado no permitido"
                });
            }

            order.status = status;
            await order.save();

            const populatedOrder = await Order.findById(order._id)
                .populate("waiter", "username")
                .populate("assignedCooker", "username");

            io.to("kitchen").emit("order:updated", populatedOrder);

            io.to(`waiter:${order.waiter}`).emit(
                "order:updated",
                populatedOrder
            );

            res.json(populatedOrder);

        } catch (error) {
            res.status(500).json({
                error: "No se pudo actualizar el pedido"
            });
        }
    });

    return router;
};
