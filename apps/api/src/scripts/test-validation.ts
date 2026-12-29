import {
  registerSchema,
  loginSchema,
} from "../modules/auth/auth.validation.js";

const registration = registerSchema.safeParse({
  name: "Nikhil",
  email: "NIKHIL@example.com",
  password: "securepassword123",
});

console.log("Registration:", registration);

const invalidLogin = loginSchema.safeParse({
  email: "invalid-email",
  password: "",
});

console.log("Invalid login:", invalidLogin);