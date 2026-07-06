const mongoose = require("mongoose");

const CodeHistorySchema = new mongoose.Schema({
  code: String,
  language: String,
  errorMessages: String,
  fixedCode: String,
  suggestions: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("CodeHistory", CodeHistorySchema);