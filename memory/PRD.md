# Khatabook AI - Product Requirements Document

## Overview
Khatabook AI is a smart ledger management application powered by AI, designed for small business owners, shopkeepers, and freelancers to track client payments and transactions.

## Original Problem Statement
Build a Khatabook-like online entry system with admin panel where admin can create clients and enter their transactions manually or through document (PDF, Word, Excel) so AI can read those transactions and add to selected clients. Admin has full CRUD rights, users don't have rights for CRUD until admin enables them.

## User Personas
1. **Admin** - First registered user, full access to all features
2. **Staff User** - Can be granted permissions by admin (Create/Edit/Delete)
3. **View-Only User** - Can view data but cannot modify unless permissions granted

## Core Requirements
- [x] User authentication (JWT-based)
- [x] Role-based access control (Admin vs User)
- [x] Client management (CRUD)
- [x] Transaction management (Credit/Debit)
- [x] Balance tracking per client
- [x] AI document extraction (Gemini)
- [x] User permission management
- [x] Dashboard with analytics
- [x] Reports with charts

## Tech Stack
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **AI**: Google Gemini for document processing

## What's Been Implemented (January 2026)

### Authentication & Authorization
- JWT-based authentication
- First user becomes admin automatically
- Admin can manage user permissions

### Client Management
- Add/Edit/Delete clients
- Client details: Name, Phone, Email, Business Name, Address
- Real-time balance tracking
- Search functionality

### Transaction Management
- Manual credit/debit entry
- Transaction date selection
- Description for each transaction
- Automatic balance updates

### AI Document Upload
- Upload PDF, DOCX, XLSX, CSV files
- AI extracts transactions using Gemini
- Select client and add extracted transactions
- Preview before adding

### Dashboard
- Total clients count
- Total received (credits)
- Total given (debits)
- Net balance
- Recent transactions list

### Reports
- Daily transaction chart (Credit vs Debit)
- Date range filtering
- Top clients by balance

### User Management (Admin Only)
- View all registered users
- Toggle permissions (Create/Edit/Delete)
- Delete users

## Prioritized Backlog

### P0 (Critical)
- All core features implemented ✓

### P1 (High Priority)
- Export transactions to PDF/Excel
- Transaction reminders/notifications
- Bulk transaction import from CSV

### P2 (Medium Priority)
- Multi-language support
- Dark mode
- Transaction categories/tags
- Receipt/Invoice generation

### P3 (Nice to Have)
- WhatsApp integration for reminders
- Payment gateway integration
- Mobile app (React Native)
- Backup/restore functionality

## API Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user
- `GET /api/dashboard` - Dashboard stats
- `GET/POST /api/clients` - List/Create clients
- `GET/PUT/DELETE /api/clients/{id}` - Client operations
- `GET/POST /api/transactions` - List/Create transactions
- `DELETE /api/transactions/{id}` - Delete transaction
- `POST /api/ai/extract-transactions` - AI document processing
- `POST /api/ai/bulk-add-transactions` - Add multiple transactions
- `GET /api/users` - List users (admin only)
- `PUT /api/users/{id}/permissions` - Update permissions
- `GET /api/reports/summary` - Reports data

## Next Action Items
1. Add export functionality (PDF/Excel)
2. Implement transaction reminders
3. Add transaction categories
4. Create mobile-responsive improvements
