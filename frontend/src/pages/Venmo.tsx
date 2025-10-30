import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

interface VenmoData {
  deviceId?: string;
  balance?: number;
  user?: any;
  requiresOTP?: boolean;
  otpSecret?: string;
}

export default function Venmo() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [venmoData, setVenmoData] = useState<VenmoData>({});
  const [step, setStep] = useState<'login' | 'otp' | 'authenticated'>('login');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:3000/api/venmo/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        setVenmoData(data);
        setStep('authenticated');
      } else if (response.status === 401 && data.requiresOTP) {
        // Request OTP
        await fetch('http://localhost:3000/api/venmo/request-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: data.deviceId,
            otpSecret: data.otpSecret
          }),
        });

        setVenmoData({
          deviceId: data.deviceId,
          otpSecret: data.otpSecret,
          requiresOTP: true
        });
        setStep('otp');
      } else {
        setError(data.error || 'Login failed');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:3000/api/venmo/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          deviceId: venmoData.deviceId,
          otpSecret: venmoData.otpSecret,
          otp,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setVenmoData(data);
        setStep('authenticated');
      } else {
        setError(data.error || 'OTP verification failed');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleGetBalance = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:3000/api/venmo/balance');

      const data = await response.json();

      if (response.ok) {
        setVenmoData(prev => ({ ...prev, balance: data.balance }));
      } else {
        setError(data.error || 'Failed to get balance');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('http://localhost:3000/api/venmo/logout', {
        method: 'POST',
      });
    } catch (err) {
      console.error('Logout error:', err);
    }

    setVenmoData({});
    setStep('login');
    setUsername('');
    setPassword('');
    setOtp('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-purple-50 p-8">
      <div className="max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-blue-600 mb-2">Venmo Integration</h1>
          <p className="text-gray-700">Connect your Venmo account</p>
        </header>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {step === 'login' && (
          <Card>
            <CardHeader>
              <CardTitle>Login to Venmo</CardTitle>
              <CardDescription>Enter your Venmo credentials</CardDescription>
            </CardHeader>
            <form onSubmit={handleLogin}>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Username/Email/Phone</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 border rounded-md"
                    required
                  />
                </div>
              </CardContent>
              <CardFooter>
                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? 'Logging in...' : 'Login'}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        {step === 'otp' && (
          <Card>
            <CardHeader>
              <CardTitle>Two-Factor Authentication</CardTitle>
              <CardDescription>Enter the code sent to your device</CardDescription>
            </CardHeader>
            <form onSubmit={handleVerifyOTP}>
              <CardContent>
                <label className="block text-sm font-medium mb-2">OTP Code</label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                  placeholder="Enter 6-digit code"
                  required
                />
              </CardContent>
              <CardFooter>
                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? 'Verifying...' : 'Verify OTP'}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        {step === 'authenticated' && (
          <Card>
            <CardHeader>
              <CardTitle>Account Connected</CardTitle>
              <CardDescription>Your Venmo account is connected</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-green-50 p-4 rounded-lg">
                <div className="text-sm text-gray-600 mb-1">Account Balance</div>
                <div className="text-3xl font-bold text-green-600">
                  ${venmoData.balance?.toFixed(2) || '0.00'}
                </div>
              </div>
              {venmoData.user && (
                <div className="space-y-2">
                  <div>
                    <span className="font-medium">Username:</span> {venmoData.user.username}
                  </div>
                  <div>
                    <span className="font-medium">Name:</span> {venmoData.user.display_name || venmoData.user.firstname + ' ' + venmoData.user.lastname}
                  </div>
                </div>
              )}
            </CardContent>
            <CardFooter className="flex gap-4">
              <Button onClick={handleGetBalance} disabled={loading} variant="outline">
                {loading ? 'Refreshing...' : 'Refresh Balance'}
              </Button>
              <Button onClick={handleLogout} variant="destructive">
                Logout
              </Button>
            </CardFooter>
          </Card>
        )}

        <div className="mt-8 text-center">
          <a href="/" className="text-blue-600 hover:underline">
            Back to Home
          </a>
        </div>
      </div>
    </div>
  );
}
