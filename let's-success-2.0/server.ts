import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import { DB } from './server/db.js';
import { User } from './src/types.js';

dotenv.config();

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'success_platform_super_secret_key_2026';

// Support larger uploads for screenshots/base64
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Express declaration to handle custom request typing
interface AuthRequest extends Request {
  user?: User;
}

// AUTH MIDDLEWARE
const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token missing or invalid' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { id: string; email: string };
    const user = await DB.findUserById(decoded.id);
    
    if (!user) {
      return res.status(403).json({ error: 'User associated with token no longer exists' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Token is expired or custom invalid signal' });
  }
};

const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized. Higher admin privileges required.' });
  }
  next();
};

// ==========================================
// PUBLIC & CLIENT API ROUTES
// ==========================================

// 1. REGISTER
app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password, referralCode } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required fields' });
    }

    const existingUser = await DB.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered. Proceed to login.' });
    }

    // Generate Unique Referral Code for the new user
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const cleanName = name.replace(/\s+/g, '').substring(0, 6).toUpperCase();
    const uniqueReferralCode = `${cleanName}${randomSuffix}`;

    // Validate sponsor referral code if supplied
    let sponsorReferralCode: string | undefined = undefined;
    if (referralCode) {
      const sponsor = await DB.findUserByReferralCode(referralCode);
      if (sponsor) {
        sponsorReferralCode = sponsor.referralCode;
      } else {
        return res.status(404).json({ error: 'Invalid invitation code / referral code supplied.' });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser: User = {
      id: `usr-${Math.random().toString(36).substr(2, 9)}`,
      name,
      email: email.toLowerCase(),
      role: 'user',
      referralCode: uniqueReferralCode,
      referredBy: sponsorReferralCode,
      balance: 0,
      totalEarnings: 0,
      totalWithdrawn: 0,
      createdAt: new Date().toISOString()
    };

    await DB.createUser(newUser, passwordHash);

    // Notify user
    await DB.createNotification({
      id: `notif-${Math.random().toString(36).substr(2, 9)}`,
      userId: newUser.id,
      title: "🚀 Registration Successful!",
      message: `Welcome to Let's Success 2.0, ${name}! Your referral code is ${uniqueReferralCode}. Buy a package to activate earnings!`,
      createdAt: new Date().toISOString()
    });

    // Create JWT Token
    const token = jwt.sign({ id: newUser.id, email: newUser.email }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      token,
      user: newUser
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error executing registration' });
  }
});

// 2. LOGIN
app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await DB.findUserByEmail(email);
    if (!user) {
      return res.status(400).json({ error: 'Invalid login credentials' });
    }

    const passwordHash = await DB.getUserPasswordHash(user.id);
    const isMatched = await bcrypt.compare(password, passwordHash);

    if (!isMatched) {
      return res.status(400).json({ error: 'Invalid login credentials' });
    }

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
      token,
      user
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Error occurred during login process' });
  }
});

// 3. GET CURRENT PROFILE
app.get('/api/auth/me', authenticateToken, async (req: AuthRequest, res: Response) => {
  // Re-fetch user in case balance or package changed
  const refinedUser = await DB.findUserById(req.user!.id);
  res.json({ user: refinedUser });
});

// 4. UPDATE BIO/PAYMENT PROFILE (UPI or BANK details)
app.post('/api/auth/payment-settings', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { upiId, bankName, bankAccount, bankIfsc, bankHolder } = req.body;
    
    const updated = await DB.updateUser(req.user!.id, {
      upiId,
      bankName,
      bankAccount,
      bankIfsc,
      bankHolder
    });

    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. GET LATEST PACKAGES
app.get('/api/packages', async (req: Request, res: Response) => {
  const packages = await DB.getPackages();
  res.json({ packages });
});

// 6. GET LATEST COURSES
app.get('/api/courses', async (req: Request, res: Response) => {
  const courses = await DB.getCourses();
  res.json({ courses });
});

// 7. FILE MANUAL PAYMENT SCREENSHOT AND TRANSACTION INFO (UTR)
app.post('/api/payments', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { packageId, utr, screenshotUrl } = req.body;

    if (!packageId || !utr || !screenshotUrl) {
      return res.status(400).json({ error: 'Package ID, UTR transaction ID, and Payment receipt proof are required' });
    }

    const packages = await DB.getPackages();
    const selectPackage = packages.find(p => p.id === packageId);
    if (!selectPackage) {
      return res.status(400).json({ error: 'Invalid package selection' });
    }

    const allPayments = await DB.getPayments();
    const alreadyUploaded = allPayments.some(p => p.utr.trim().toLowerCase() === utr.trim().toLowerCase() && p.status !== 'rejected');
    if (alreadyUploaded) {
      return res.status(400).json({ error: 'This UTR/Transaction ID has already been submitted or is pending verification.' });
    }

    const newPayment = await DB.createPayment({
      id: `pay-${Math.random().toString(36).substr(2, 9)}`,
      userId: req.user!.id,
      userName: req.user!.name,
      userEmail: req.user!.email,
      packageId: selectPackage.id,
      packageName: selectPackage.name,
      price: selectPackage.price,
      screenshotUrl,
      utr,
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    res.status(201).json({ success: true, payment: newPayment });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 8. FILE WITHDRAWAL REQUEST
app.post('/api/withdrawals', authenticateToken, async (req: AuthRequest, res: Response) => {
  try {
    const { amount, method } = req.body;
    const user = req.user!;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Kindly supply a valid withdrawal amount greater than ₹0' });
    }

    if (user.balance < amount) {
      return res.status(400).json({ error: `Insufficient wallet balance. You can withdraw up to ₹${user.balance}` });
    }

    if (method === 'upi' && !user.upiId) {
      return res.status(400).json({ error: 'Please update your UPI ID in dashboard profile state to submit withdrawal.' });
    }

    if (method === 'bank' && (!user.bankAccount || !user.bankIfsc)) {
      return res.status(400).json({ error: 'Please update complete Bank Details in dashboard profile to proceed.' });
    }

    const withdrawal = await DB.createWithdrawal({
      id: `wdr-${Math.random().toString(36).substr(2, 9)}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      amount,
      method,
      details: {
        upiId: user.upiId,
        bankName: user.bankName,
        bankAccount: user.bankAccount,
        bankIfsc: user.bankIfsc,
        bankHolder: user.bankHolder || user.name
      },
      status: 'pending',
      createdAt: new Date().toISOString()
    });

    res.status(201).json({ success: true, withdrawal });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 9. REQUISITE USER NOTIFICATIONS AND STATS
app.get('/api/notifications', authenticateToken, async (req: AuthRequest, res: Response) => {
  const allNotif = await DB.getNotifications();
  const allNotices = await DB.getNotices();
  
  // Filter for specific user notifications + public notices
  const userNotif = allNotif.filter(n => !n.userId || n.userId === 'all' || n.userId === req.user!.id);
  
  res.json({
    notifications: userNotif.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    notices: allNotices.filter(n => n.isActive)
  });
});

// 10. REQUISITE REFERRALS AND TRANSACTIONS FOR USER PROFILE STATS
app.get('/api/referrals', authenticateToken, async (req: AuthRequest, res: Response) => {
  const user = req.user!;
  const allUsers = await DB.getUsers();
  const allPayments = await DB.getPayments();
  const allCommissions = await DB.getCommissions();
  const allWithdrawals = await DB.getWithdrawals();

  // Direct referrals signed up with my code
  const directReferrals = allUsers.filter(u => u.referredBy === user.referralCode);
  
  // Personal transactions / payment history
  const personalPayments = allPayments.filter(p => p.userId === user.id);
  
  // Commissions received
  const myCommissions = allCommissions.filter(c => c.userId === user.id);
  
  // Withdrawals history
  const myWithdrawals = allWithdrawals.filter(w => w.userId === user.id);

  // Leaderboard statistics - High Commission System top earners
  const leaderboard = allUsers
    .filter(u => u.totalEarnings > 0)
    .map(u => ({ name: u.name, earnings: u.totalEarnings, role: u.role }))
    .sort((a, b) => b.earnings - a.earnings)
    .slice(0, 10);

  res.json({
    directReferralsCount: directReferrals.length,
    directReferrals: directReferrals.map(r => ({
      name: r.name,
      email: r.email,
      createdAt: r.createdAt,
      activePackageId: r.activePackageId
    })),
    payments: personalPayments,
    commissions: myCommissions,
    withdrawals: myWithdrawals,
    leaderboard
  });
});


// ==========================================
// ADMIN PANEL ENDPOINTS
// ==========================================

// 1. DASHBOARD ANALYTICS OVERVIEW
app.get('/api/admin/stats', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  const users = await DB.getUsers();
  const payments = await DB.getPayments();
  const withdrawals = await DB.getWithdrawals();
  const courses = await DB.getCourses();

  const activeMembers = users.filter(u => u.activePackageId !== undefined).length;
  const totalEarnings = payments.filter(p => p.status === 'approved').reduce((acc, curr) => acc + curr.price, 0);
  const paidWithdrawals = withdrawals.filter(w => w.status === 'approved').reduce((acc, curr) => acc + curr.amount, 0);
  
  const pendingPayments = payments.filter(p => p.status === 'pending').length;
  const pendingWithdrawals = withdrawals.filter(w => w.status === 'pending').length;

  res.json({
    activeMembers,
    totalEarnings, // Gross revenue
    paidWithdrawals, // Net paid payouts
    pendingPayments,
    pendingWithdrawals,
    totalCourses: courses.length,
    registeredUsersCount: users.length
  });
});

// 2. ADMIN LIST USERS
app.get('/api/admin/users', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  const users = await DB.getUsers();
  res.json({ users });
});

// 3. ADMIN LIST PAYMENTS (VERIFICATIONS)
app.get('/api/admin/payments', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  const payments = await DB.getPayments();
  res.json({ payments });
});

// 4. ADMIN APPROVE/REJECT PAYMENT
app.post('/api/admin/payments/:id/verify', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body; // status: 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    const updated = await DB.updatePaymentStatus(id, status, reason);
    if (!updated) {
      return res.status(404).json({ error: 'Payment record not found' });
    }

    res.json({ success: true, payment: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. ADMIN LIST WITHDRAWAL REQUESTS
app.get('/api/admin/withdrawals', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  const withdrawals = await DB.getWithdrawals();
  res.json({ withdrawals });
});

// 6. ADMIN APPROVE/REJECT WITHDRAWAL
app.post('/api/admin/withdrawals/:id/verify', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'approved' | 'rejected'

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected' });
    }

    const updated = await DB.updateWithdrawalStatus(id, status);
    if (!updated) {
      return res.status(404).json({ error: 'Withdrawal verification entry not found' });
    }

    res.json({ success: true, withdrawal: updated });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 7. ADMIN UPLOAD COURSE
app.post('/api/admin/courses', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { packageId, title, description, videoUrl, duration, lessonsCount, thumbnailUrl } = req.body;

    if (!packageId || !title || !videoUrl) {
      return res.status(400).json({ error: 'Package ID, Title and Video URL are required fields' });
    }

    const newCourse = await DB.createCourse({
      id: `course-${Math.random().toString(36).substr(2, 9)}`,
      packageId,
      title,
      description: description || 'Master premium digital skills with live recorded trainings.',
      thumbnailUrl: thumbnailUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
      videoUrl,
      duration: duration || '3h 30m',
      lessonsCount: lessonsCount || 10
    });

    res.status(201).json({ success: true, course: newCourse });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 8. ADMIN DELETE COURSE
app.delete('/api/admin/courses/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await DB.deleteCourse(id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 9. ADMIN ADD/DELETE NOTICE ANNOUNCEMENT
app.post('/api/admin/notices', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Notice title and content are required' });
    }
    const notice = await DB.createNotice(title, content);
    res.status(201).json({ success: true, notice });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/notices/:id', authenticateToken, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await DB.deleteNotice(id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});


// ==========================================
// VITE DEV SERVER / PRODUCTION SERVING
// ==========================================

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve production static assets compiled inside dist/ Client
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Let's Success 2.0 full-stack active running on port ${PORT}`);
  });
}

start();
