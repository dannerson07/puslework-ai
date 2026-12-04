function validateEmployee(req, res, next) {
  const { name, email } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Employee name is required." });
  }

  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: "Enter a valid employee email." });
  }

  req.employeeInput = {
    name: name.trim(),
    email: email.trim(),
  };

  next();
}

module.exports = validateEmployee;