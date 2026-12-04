const employees = [];
let nextId = 1;

function listEmployees(req, res) {
  res.json(employees);
}

function createEmployee(req, res) {
  const employee = { id: nextId++, ...req.employeeInput };
  employees.push(employee);

  res
    .location(`/api/employees/${employee.id}`)
    .status(201)
    .json(employee);
}

function loadEmployee(req, res, next, rawId) {
  const id = Number(rawId);

  if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(id)) {
    return res.status(400).json({
      error: "Employee ID must be a positive integer.",
    });
  }

  const employee = employees.find((item) => item.id === id);

  if (!employee) {
    return res.status(404).json({ error: "Employee not found." });
  }

  req.employee = employee;
  next();
}

function getEmployee(req, res) {
  res.json(req.employee);
}

function updateEmployee(req, res) {
  Object.assign(req.employee, req.employeeInput);
  res.json(req.employee);
}

function deleteEmployee(req, res) {
  const index = employees.indexOf(req.employee);
  employees.splice(index, 1);
  res.status(204).end();
}

module.exports = {
  listEmployees,
  createEmployee,
  loadEmployee,
  getEmployee,
  updateEmployee,
  deleteEmployee,
};