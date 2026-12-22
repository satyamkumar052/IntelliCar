import Thread from "../models/thread.model.js";
import getGeminiResponse from "../utils/gemini.js";

// Keep whole user/assistant pairs when trimming the context for a new question.
const HISTORY_PAIRS = 11;

// @route   POST /api/chat
// @desc    Send a message to the AI and save the conversation thread
export const sendMessage = async (req, res) => {
    try {
        const { threadId, message } = req.body;

        if (typeof message !== 'string' || !message.trim() || message.length > 4000 || (threadId != null && typeof threadId !== 'string')) {
            return res.status(400).json({ success: false, error: "Use a message of 1 to 4,000 characters." });
        }

        let thread;
        if (threadId) {
            // Find existing thread
            thread = await Thread.findOne({ threadId, user: req.user._id }).slice('messages', -2 * HISTORY_PAIRS);
            if (!thread) {
                return res.status(404).json({ success: false, error: "Thread not found" });
            }
        } else {
            // Create anew thread if not provided
            const newThreadId = crypto.randomUUID();
            thread = new Thread({ user: req.user._id, threadId: newThreadId, messages: [] });
        }

        // Add user message
        thread.messages.push({ role: "user", content: message });

        // Get AI response
        const aiResponse = await getGeminiResponse(thread.messages);

        // Add AI response as assistant
        thread.messages.push({ role: "assistant", content: aiResponse });
        thread.updatedAt = Date.now();

        // Atomically append both turns without overwriting concurrent messages.
        if (thread.isNew) {
            await thread.save();
        } else {
            await Thread.updateOne({ _id: thread._id, user: req.user._id }, {
                $push: { messages: { $each: thread.messages.slice(-2), $slice: -200 } },
                $set: { updatedAt: thread.updatedAt }
            });
        }

        res.status(200).json({ 
            success: true,
            threadId: thread.threadId, 
            response: aiResponse
        });

    } catch (error) {
        console.error('Chat service unavailable:', error.name);
        
        const limited = error.status === 429 || error.response?.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(error.message);
        const errorMessage = limited
            ? "IntelliBot has reached its request limit. Please try again later."
            : "Chat is temporarily unavailable. Please try again later.";

        res.status(503).json({ success: false, error: errorMessage });
    }
};

// @route   GET /api/chat/:threadId
// @desc    Get chat thread history
export const getThread = async (req, res) => {
    try {
        const { threadId } = req.params;
        const thread = await Thread.findOne({ threadId, user: req.user._id });
        
        if (!thread) {
            return res.status(404).json({ success: false, error: "Thread not found" });
        }
        
        res.status(200).json({ success: true, thread });
    } catch (error) {
        console.error("Fetch Thread Error:", error.message);
        res.status(500).json({ success: false, error: "Internal Server Error" });
    }
};
