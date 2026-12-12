require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

async function createUsers() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const users = [
            {
                username: "mozo",
                password: "123456",
                role: "mozo"
            },
            {
                username: "mozo2",
                password: "123456",
                role: "mozo"
            },
            {
                username: "cocinero",
                password: "123456",
                role: "cocinero"
            },
            {
                username: "cocinero2",
                password: "123456",
                role: "cocinero"
            }
        ];

        for (const data of users) {
            const exists = await User.findOne({
                username: data.username
            });

            if (exists) {
                console.log(
                    `El usuario ${data.username} ya existe`
                );
                continue;
            }

            const hashedPassword = await bcrypt.hash(
                data.password,
                10
            );

            await User.create({
                username: data.username,
                password: hashedPassword,
                role: data.role
            });

            console.log(
                `Usuario ${data.username} creado`
            );
        }

    } catch (error) {
        console.error(error);
    } finally {
        await mongoose.disconnect();
    }
}

createUsers();