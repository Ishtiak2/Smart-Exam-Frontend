// Authentication related functions

class Auth {
    static async register(userData) {
        try {
            const response = await Utils.post('/auth/register', userData);
            
            if (response.token) {
                Utils.setToken(response.token);
                Utils.setUser(response.user);
                Utils.showSuccess('Registration successful!');
                this.redirectToDashboard(response.user.role);
            }
            
            return response;
        } catch (error) {
            Utils.showError(error.message);
            throw error;
        }
    }

    static async login(credentials) {
        try {
            const response = await Utils.post('/auth/login', credentials);
            
            if (response.token) {
                Utils.setToken(response.token);
                Utils.setUser(response.user);
                Utils.showSuccess('Login successful!');
                this.redirectToDashboard(response.user.role);
            }
            
            return response;
        } catch (error) {
            Utils.showError(error.message);
            throw error;
        }
    }

    static async logout() {
        try {
            await Utils.post('/auth/logout');
            Utils.logout();
        } catch (error) {
            console.error('Logout error:', error);
            Utils.logout(); // Force logout even if API call fails
        }
    }

    static async getProfile() {
        try {
            return await Utils.get('/auth/profile');
        } catch (error) {
            if (error.message.includes('token') || error.message.includes('401')) {
                Utils.logout();
            }
            throw error;
        }
    }

    static redirectToDashboard(role) {
        const dashboardUrls = {
            admin: '/admin/dashboard.html',
            teacher: '/teacher/dashboard.html',
            student: '/student/dashboard.html'
        };

        window.location.href = dashboardUrls[role] || '/';
    }

    static checkAuth() {
        if (!Utils.isAuthenticated()) {
            window.location.href = '/login.html';
            return false;
        }
        return true;
    }

    static checkRole(requiredRole) {
        const user = Utils.getUser();
        if (!user || user.role !== requiredRole) {
            Utils.showError('Access denied. Insufficient permissions.');
            this.redirectToDashboard(user?.role || 'student');
            return false;
        }
        return true;
    }

    static initAuthCheck() {
        // Check if user is authenticated on protected pages
        const protectedPaths = ['/admin/', '/teacher/', '/student/'];
        const currentPath = window.location.pathname;
        
        const isProtectedPage = protectedPaths.some(path => currentPath.includes(path));
        
        if (isProtectedPage && !this.checkAuth()) {
            return false;
        }

        // Check role-specific access
        const user = Utils.getUser();
        if (user && isProtectedPage) {
            if (currentPath.includes('/admin/') && !this.checkRole('admin')) {
                return false;
            }
            if (currentPath.includes('/teacher/') && !this.checkRole('teacher')) {
                return false;
            }
            if (currentPath.includes('/student/') && !this.checkRole('student')) {
                return false;
            }
        }

        return true;
    }
}

// Form handlers
class AuthForms {
    static initLoginForm() {
        const form = document.getElementById('loginForm');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = Utils.getFormData(form);
            
            // Validation
            if (!formData.email || !formData.password) {
                Utils.showError('Please fill in all fields');
                return;
            }

            if (!Utils.validateEmail(formData.email)) {
                Utils.showError('Please enter a valid email address');
                return;
            }

            try {
                Utils.showLoading();
                await Auth.login(formData);
            } catch (error) {
                console.error('Login failed:', error);
            } finally {
                Utils.hideLoading();
            }
        });
    }

    static initRegisterForm() {
        const form = document.getElementById('registerForm');
        if (!form) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = Utils.getFormData(form);
            
            // Validation
            const requiredFields = ['username', 'email', 'password', 'full_name', 'role'];
            for (let field of requiredFields) {
                if (!formData[field]) {
                    Utils.showError(`Please fill in the ${field.replace('_', ' ')} field`);
                    return;
                }
            }

            if (!Utils.validateEmail(formData.email)) {
                Utils.showError('Please enter a valid email address');
                return;
            }

            if (!Utils.validatePassword(formData.password)) {
                Utils.showError('Password must be at least 6 characters long');
                return;
            }

            if (formData.password !== formData.confirmPassword) {
                Utils.showError('Passwords do not match');
                return;
            }

            // Remove confirmPassword before sending
            delete formData.confirmPassword;

            try {
                Utils.showLoading();
                await Auth.register(formData);
            } catch (error) {
                console.error('Registration failed:', error);
            } finally {
                Utils.hideLoading();
            }
        });
    }

    static initLogoutButtons() {
        const logoutButtons = document.querySelectorAll('.logout-btn, .btn-logout');
        
        logoutButtons.forEach(button => {
            button.addEventListener('click', async (e) => {
                e.preventDefault();
                
                if (confirm('Are you sure you want to logout?')) {
                    try {
                        await Auth.logout();
                    } catch (error) {
                        console.error('Logout error:', error);
                    }
                }
            });
        });
    }
}

// Profile management
class Profile {
    static async loadProfile() {
        try {
            const response = await Auth.getProfile();
            return response.user;
        } catch (error) {
            console.error('Failed to load profile:', error);
            throw error;
        }
    }

    static displayUserInfo() {
        const user = Utils.getUser();
        if (!user) return;

        // Update user name displays
        const userNameElements = document.querySelectorAll('.user-name');
        userNameElements.forEach(el => {
            el.textContent = user.full_name;
        });

        // Update user role displays
        const userRoleElements = document.querySelectorAll('.user-role');
        userRoleElements.forEach(el => {
            el.textContent = user.role.charAt(0).toUpperCase() + user.role.slice(1);
        });

        // Update user email displays
        const userEmailElements = document.querySelectorAll('.user-email');
        userEmailElements.forEach(el => {
            el.textContent = user.email;
        });

        // Update user initials for avatars
        const userAvatarElements = document.querySelectorAll('.user-avatar');
        userAvatarElements.forEach(el => {
            const initials = user.full_name
                .split(' ')
                .map(name => name.charAt(0))
                .join('')
                .toUpperCase()
                .substring(0, 2);
            el.textContent = initials;
        });
    }

    static async refreshProfile() {
        try {
            const user = await this.loadProfile();
            Utils.setUser(user);
            this.displayUserInfo();
            return user;
        } catch (error) {
            console.error('Failed to refresh profile:', error);
            throw error;
        }
    }
}

// Initialize authentication when page loads
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    Auth.initAuthCheck();
    
    // Initialize forms
    AuthForms.initLoginForm();
    AuthForms.initRegisterForm();
    AuthForms.initLogoutButtons();
    
    // Display user info if authenticated
    if (Utils.isAuthenticated()) {
        Profile.displayUserInfo();
    }
    
    // Redirect authenticated users away from login/register pages
    const currentPath = window.location.pathname;
    if (Utils.isAuthenticated() && (currentPath.includes('login') || currentPath.includes('register'))) {
        const user = Utils.getUser();
        Auth.redirectToDashboard(user.role);
    }
});
