import ForumPost from '../models/ForumPost.js';
import ForumReply from '../models/ForumReply.js';

// @desc    Get all forum posts
// @route   GET /api/forum
// @access  Private
export const getPosts = async (req, res, next) => {
  try {
    const posts = await ForumPost.find()
      .populate('author', 'name _id')
      .sort({ createdAt: -1 });

    const counts = await ForumReply.aggregate([
      { $group: { _id: '$post', count: { $sum: 1 } } }
    ]);
    const byPost = new Map(counts.map(row => [String(row._id), row.count]));
    const postsWithReplyCount = posts.map(post => ({
      ...post.toObject(), replyCount: byPost.get(String(post._id)) || 0
    }));

    res.json({ success: true, data: postsWithReplyCount });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new formulation post
// @route   POST /api/forum
// @access  Private
export const createPost = async (req, res, next) => {
  try {
    const { title, content, tags } = req.body;

    if (typeof title !== 'string' || !title.trim() || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Title and content are required' });
    }

    if (tags && (!Array.isArray(tags) || tags.length > 12 || tags.some(tag => typeof tag !== 'string' || tag.length > 40))) {
      return res.status(400).json({ message: 'Use up to 12 tags of 40 characters each.' });
    }

    const post = await ForumPost.create({
      title,
      content,
      tags: tags || [],
      author: req.user._id,
    });

    const populatedPost = await ForumPost.findById(post._id).populate('author', 'name _id');

    const io = req.app.get('io');
    if (io) {
      io.emit('new_discussion', { ...populatedPost._doc, replyCount: 0 });
    }

    res.status(201).json({ success: true, data: populatedPost });
  } catch (error) {
    next(error);
  }
};

// @desc    Get post by ID with replies
// @route   GET /api/forum/:id
// @access  Private
export const getPostById = async (req, res, next) => {
  try {
    const post = await ForumPost.findById(req.params.id).populate('author', 'name _id');

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const replies = await ForumReply.find({ post: req.params.id })
      .populate('author', 'name _id')
      .sort({ createdAt: 1 });

    res.json({ success: true, data: { post, replies } });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a reply to a post
// @route   POST /api/forum/:id/reply
// @access  Private
export const addReply = async (req, res, next) => {
  try {
    const { content } = req.body;

    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Reply content is required' });
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.isResolved) {
      return res.status(400).json({ success: false, message: 'Discussion is marked as solved and cannot accept new replies.' });
    }

    const reply = await ForumReply.create({
      post: req.params.id,
      content,
      author: req.user._id,
    });

    const populatedReply = await ForumReply.findById(reply._id).populate('author', 'name _id');

    const io = req.app.get('io');
    if (io) {
      io.emit('new_reply', { discussionId: req.params.id, reply: populatedReply });
    }

    res.status(201).json({ success: true, data: populatedReply });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark post as resolved
// @route   PUT /api/forum/:id/resolve
// @access  Private
export const resolvePost = async (req, res, next) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to resolve this discussion' });
    }

    post.isResolved = true;
    await post.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('discussion_resolved', { discussionId: post._id });
    }

    res.json({ success: true, message: 'Discussion marked as solved' });
  } catch (error) {
    next(error);
  }
};
