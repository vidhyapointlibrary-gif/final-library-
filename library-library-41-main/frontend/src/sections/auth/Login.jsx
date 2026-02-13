import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ArrowRight, Shield, BookOpen, Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Checkbox } from '../../components/ui/checkbox';
import { authAPI } from '../../services/api';

export default function Login({ onLogin, onForgotPassword, onSignUp }) {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('admin@librarymanager.com');
  const [password, setPassword] = useState('admin123');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authAPI.login(email, password, rememberMe);
      onLogin();
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.detail || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-stone-100">
      {/* Left Side - Hero Image */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden">
        <img 
          src="https://images.unsplash.com/photo-1597920940566-a77511f9327d?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200"
          alt="Library interior"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/40 to-stone-950/20" />
        
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <span className="text-white text-xl font-heading font-bold tracking-tight">
              LibraryManager
            </span>
          </div>
          
          <div className="space-y-6">
            <h1 className="text-5xl font-heading font-bold text-white leading-[1.1] tracking-tight">
              Your Study Space,<br />
              <span className="text-amber-400">Simplified.</span>
            </h1>
            <p className="text-stone-300 text-lg max-w-md leading-relaxed">
              Effortlessly manage students, seats, attendance, and finances—all in one beautiful dashboard.
            </p>
            
            <div className="flex gap-4 pt-4">
              <div className="glass rounded-2xl p-4 border border-white/10 flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
                  <Shield className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">Secure</p>
                  <p className="text-stone-400 text-xs">Enterprise-grade</p>
                </div>
              </div>
              <div className="glass rounded-2xl p-4 border border-white/10 flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">Smart</p>
                  <p className="text-stone-400 text-xs">Auto-insights</p>
                </div>
              </div>
            </div>
          </div>
          
          <p className="text-stone-500 text-sm">
            Trusted by 500+ libraries across India
          </p>
        </div>
      </div>
      
      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-md animate-fade-in">
          {/* Mobile Logo */}
          <div className="flex lg:hidden items-center gap-3 mb-10 justify-center">
            <div className="w-11 h-11 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <span className="text-stone-900 text-xl font-heading font-bold">
              LibraryManager
            </span>
          </div>
          
          <div className="text-center lg:text-left mb-8">
            <h2 className="text-3xl font-heading font-bold text-stone-900 mb-2">
              Welcome back
            </h2>
            <p className="text-stone-500">
              Sign in to continue to your dashboard
            </p>
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-stone-700">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@library.com"
                  data-testid="login-email-input"
                  className="pl-12 h-12 bg-stone-50 border-stone-200 rounded-xl 
                           focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-medium text-stone-700">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  data-testid="login-password-input"
                  className="pl-12 pr-12 h-12 bg-stone-50 border-stone-200 rounded-xl 
                           focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors"
                  data-testid="toggle-password-visibility"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked)}
                  data-testid="remember-me-checkbox"
                  className="border-stone-300 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
                />
                <label htmlFor="remember" className="text-sm text-stone-600 cursor-pointer select-none">
                  Remember me
                </label>
              </div>
              <button
                type="button"
                onClick={onForgotPassword}
                data-testid="forgot-password-link"
                className="text-sm text-amber-600 hover:text-amber-700 font-medium transition-colors"
              >
                Forgot password?
              </button>
            </div>
            
            {error && (
              <div 
                className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm animate-fade-in"
                data-testid="login-error-message"
              >
                {error}
              </div>
            )}
            
            <Button
              type="submit"
              disabled={loading}
              data-testid="login-submit-button"
              className="w-full h-12 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-xl 
                       flex items-center justify-center gap-2 shadow-lg shadow-amber-500/25
                       disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200
                       active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </Button>
          </form>
          
          <div className="mt-8 pt-6 border-t border-stone-200">
            <p className="text-center text-sm text-stone-500">
              Don't have an account?{' '}
              <button
                onClick={onSignUp}
                data-testid="signup-link"
                className="text-amber-600 hover:text-amber-700 font-semibold transition-colors"
              >
                Create one
              </button>
            </p>
          </div>
          
          {/* Demo credentials hint */}
          <div className="mt-6 p-4 bg-stone-100 rounded-xl">
            <p className="text-xs text-stone-500 text-center">
              <span className="font-medium">Demo:</span> admin@librarymanager.com / admin123
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
