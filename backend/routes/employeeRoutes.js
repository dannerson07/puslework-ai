const express = require("express");
const employees = require("../controllers/employeeController");
const validateEmployee = require("../middleware/validateEmployee");

const router = express.Router();

router.param("id", employees.loadEmployee);

router.get("/", employees.listEmployees);
router.post("/", validateEmployee, employees.createEmployee);

router.get("/:id", employees.getEmployee);
router.put("/:id", validateEmployee, employees.updateEmployee);
router.delete("/:id", employees.deleteEmployee);

module.exports = router;