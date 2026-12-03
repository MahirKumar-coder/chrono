const { enhanceTaskText } = require('../services/ai.service');

const MAX_INPUT_LENGTH = 300;

exports.enhanceTask = async (req, res, next) => {
  try {
    const body = req.body || {};
    const input = typeof body.input === 'string' ? body.input.trim() : '';

    if (input.length < 2 || input.length > MAX_INPUT_LENGTH) {
      return res.status(400).json({
        error: `Task input must be between 2 and ${MAX_INPUT_LENGTH} characters.`,
      });
    }

    const result = await enhanceTaskText(input);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
};