const express = require("express");
const router = express.Router();
const { analyzeCode, chat } = require("../controllers/aiController");
const CodeHistory = require("../models/CodeHistory");

router.post("/chat", chat);
router.post("/analyze", analyzeCode);
router.get("/history", async (req, res) => {
  const data = await CodeHistory.find().sort({ createdAt: -1 });
  res.json(data);
});

module.exports = router;