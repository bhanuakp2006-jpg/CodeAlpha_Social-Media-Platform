// State
let state = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    currentView: 'feed', // 'auth', 'feed', 'profile'
    viewingProfile: null
};

// DOM Elements
const views = {
    auth: document.getElementById('auth-view'),
    feed: document.getElementById('feed-view'),
    profile: document.getElementById('profile-view')
};
const navLinks = document.getElementById('nav-links');
const navBrand = document.getElementById('nav-brand');

// API helpers
const api = async (endpoint, options = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
    
    const res = await fetch(`/api${endpoint}`, { ...options, headers });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'API Error');
    return data;
};

// Routing & View Management
const navigate = (view, profileUsername = null) => {
    if (!state.token && view !== 'auth') {
        view = 'auth';
    }
    
    // Hide all
    Object.values(views).forEach(el => el.classList.add('hidden'));
    
    // Show target
    views[view].classList.remove('hidden');
    state.currentView = view;
    state.viewingProfile = profileUsername;
    
    updateNav();
    
    // Load data based on view
    if (view === 'feed') loadFeed();
    if (view === 'profile' && profileUsername) loadProfile(profileUsername);
};

const updateNav = () => {
    if (state.token) {
        navLinks.innerHTML = `
            <a href="#" onclick="navigate('feed'); return false;">Feed</a>
            <a href="#" onclick="navigate('profile', '${state.user.username}'); return false;">Profile</a>
            <a href="#" onclick="logout(); return false;">Logout</a>
        `;
    } else {
        navLinks.innerHTML = ``;
    }
};

// Auth Logic
let isLogin = true;
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubmit = document.getElementById('auth-submit');
const emailGroup = document.getElementById('email-group');
const authSwitchLink = document.getElementById('auth-switch-link');
const authSwitchText = document.getElementById('auth-switch-text');

authSwitchLink.addEventListener('click', (e) => {
    e.preventDefault();
    isLogin = !isLogin;
    authTitle.textContent = isLogin ? 'Welcome Back' : 'Create Account';
    authSubmit.textContent = isLogin ? 'Log In' : 'Sign Up';
    authSwitchText.textContent = isLogin ? "Don't have an account?" : "Already have an account?";
    authSwitchLink.textContent = isLogin ? "Sign Up" : "Log In";
    emailGroup.style.display = isLogin ? 'none' : 'block';
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const email = document.getElementById('email').value;

    try {
        if (isLogin) {
            const data = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
            state.token = data.token;
            state.user = data.user;
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            navigate('feed');
        } else {
            await api('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password }) });
            alert('Registration successful! Please log in.');
            authSwitchLink.click(); // switch to login
        }
    } catch (err) {
        alert(err.message);
    }
});

const logout = () => {
    state.token = null;
    state.user = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('auth');
};

// Feed Logic
const feedContainer = document.getElementById('feed-container');
const createPostForm = document.getElementById('create-post-form');

createPostForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = document.getElementById('post-content').value;
    try {
        await api('/posts', { method: 'POST', body: JSON.stringify({ content }) });
        document.getElementById('post-content').value = '';
        loadFeed();
    } catch (err) {
        alert(err.message);
    }
});

const loadFeed = async () => {
    try {
        const posts = await api('/posts');
        renderPosts(posts, feedContainer);
    } catch (err) {
        console.error(err);
    }
};

const toggleLike = async (postId) => {
    try {
        await api(`/posts/${postId}/like`, { method: 'POST' });
        if (state.currentView === 'feed') loadFeed();
        if (state.currentView === 'profile') loadProfile(state.viewingProfile);
    } catch (err) {
        alert(err.message);
    }
};

const showComments = async (postId, containerId) => {
    const container = document.getElementById(containerId);
    if (!container.classList.contains('hidden')) {
        container.classList.add('hidden');
        return;
    }
    
    try {
        const comments = await api(`/posts/${postId}/comments`);
        container.innerHTML = `
            ${comments.map(c => `
                <div class="comment">
                    <span class="comment-author"><a href="#" onclick="navigate('profile', '${c.username}'); return false;" style="color: var(--text-color); text-decoration: none;">${c.username}</a></span>
                    ${c.content}
                </div>
            `).join('')}
            <form class="comment-form" onsubmit="addComment(event, ${postId}, '${containerId}')">
                <input type="text" class="comment-input" placeholder="Add a comment..." required>
                <button type="submit" class="comment-btn">Post</button>
            </form>
        `;
        container.classList.remove('hidden');
    } catch (err) {
        alert(err.message);
    }
};

window.addComment = async (e, postId, containerId) => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const content = input.value;
    try {
        await api(`/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ content }) });
        input.value = '';
        // reload comments
        const container = document.getElementById(containerId);
        container.classList.add('hidden'); // force re-fetch
        showComments(postId, containerId);
    } catch (err) {
        alert(err.message);
    }
};

const renderPosts = (posts, container) => {
    container.innerHTML = posts.map(post => `
        <div class="post-card glass">
            <div class="post-header">
                <a href="#" class="post-author" onclick="navigate('profile', '${post.username}'); return false;">${post.username}</a>
                <span class="post-date">${new Date(post.created_at).toLocaleDateString()}</span>
            </div>
            <div class="post-body">${post.content}</div>
            <div class="post-footer">
                <button class="action-btn" onclick="toggleLike(${post.id})">
                    ❤️ ${post.like_count || 0}
                </button>
                <button class="action-btn" onclick="showComments(${post.id}, 'comments-${post.id}')">
                    💬 ${post.comment_count || 0}
                </button>
            </div>
            <div id="comments-${post.id}" class="comments-section hidden"></div>
        </div>
    `).join('');
};

// Profile Logic
const profileUsernameEl = document.getElementById('profile-username');
const profileAvatarEl = document.querySelector('.profile-avatar');
const profileFollowersEl = document.getElementById('profile-followers');
const profileFollowingEl = document.getElementById('profile-following');
const followBtn = document.getElementById('follow-btn');
const profilePostsContainer = document.getElementById('profile-posts-container');

const loadProfile = async (username) => {
    try {
        const query = state.user ? `?currentUserId=${state.user.id}` : '';
        const user = await api(`/users/${username}${query}`);
        profileUsernameEl.textContent = user.username;
        profileAvatarEl.textContent = user.username[0].toUpperCase();
        profileFollowersEl.textContent = user.followers;
        profileFollowingEl.textContent = user.following;
        
        // Follow button logic
        if (state.user && state.user.username !== username) {
            followBtn.classList.remove('hidden');
            followBtn.textContent = user.is_following ? 'Unfollow' : 'Follow';
            followBtn.onclick = () => toggleFollow(username);
        } else {
            followBtn.classList.add('hidden');
        }

        // Fetch user's posts
        const allPosts = await api('/posts');
        const userPosts = allPosts.filter(p => p.username === username);
        renderPosts(userPosts, profilePostsContainer);
    } catch (err) {
        alert(err.message);
        navigate('feed');
    }
};

const toggleFollow = async (username) => {
    try {
        await api(`/users/${username}/follow`, { method: 'POST' });
        loadProfile(username);
    } catch (err) {
        alert(err.message);
    }
};

navBrand.addEventListener('click', (e) => {
    e.preventDefault();
    if (state.token) navigate('feed');
});

// Initialization
if (state.token) {
    navigate('feed');
} else {
    navigate('auth');
}
