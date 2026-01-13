# CHOLA Restaurant - Table Reservation System Documentation

## Overview
The CHOLA Restaurant application now includes a comprehensive table reservation system that works for both authenticated customers and guest users. The system provides visual table selection, real-time availability checking, and seamless integration with the existing restaurant management system.

## Features Implemented

### 1. Customer Reservation System
- **Location**: `src/components/Customer/CustomerWebsite.tsx`
- **Component**: `src/components/Customer/ReservationSystem.tsx`
- **Features**:
  - Full reservation management for authenticated users
  - Visual table selection with real-time availability
  - Integration with user profile and reward system
  - Reservation history and tracking

### 2. Guest Reservation System
- **Location**: `src/components/Guest/GuestWebsite.tsx`
- **Component**: `src/components/Guest/GuestReservation.tsx`
- **Features**:
  - Guest users can make reservations without creating an account
  - Collects guest information (name, email, phone)
  - Post-reservation sign-up prompts
  - Same visual table selection interface

### 3. Visual Table Selection Component
- **Location**: `src/components/Customer/TableSelection.tsx`
- **Features**:
  - Interactive 5x4 grid layout showing all 20 tables
  - Real-time availability with color-coded status
  - Table capacity filtering based on guest count
  - Location information (Window Side, Center, Private Corner, VIP Section)
  - Refresh functionality to update availability

### 4. Backend API Integration
- **Location**: `backend/src/routes/reservations.js`
- **Features**:
  - Support for both authenticated and guest reservations
  - Real-time table availability checking
  - Enhanced validation for guest data
  - Integration with MySQL database

## User Flows

### Customer Reservation Flow
1. **Login** as authenticated customer
2. **Navigate** to "Reservations" in the sidebar
3. **Select** date and time for reservation
4. **Choose** number of guests
5. **Select** available table from visual grid
6. **Submit** reservation with automatic table assignment
7. **Track** reservation in "My Reservations" section

### Guest Reservation Flow
1. **Visit** guest website
2. **Navigate** to "Reservations" section
3. **Fill** guest information form (name, email, phone)
4. **Select** date, time, and number of guests
5. **Choose** available table from visual grid
6. **Submit** reservation
7. **Receive** confirmation and sign-up prompt
8. **Optionally** create account for future reservations

## Database Schema

### Reservations Table
```sql
CREATE TABLE reservations (
  id VARCHAR(36) PRIMARY KEY,
  customer_id VARCHAR(36) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  reservation_date DATE NOT NULL,
  reservation_time TIME NOT NULL,
  guests INT NOT NULL,
  table_number INT,
  status ENUM('pending', 'confirmed', 'seated', 'completed', 'cancelled') DEFAULT 'pending',
  special_requests TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Restaurant Tables Table
```sql
CREATE TABLE restaurant_tables (
  id VARCHAR(36) PRIMARY KEY,
  table_number INT UNIQUE NOT NULL,
  capacity INT NOT NULL,
  location VARCHAR(100) NOT NULL,
  is_available BOOLEAN DEFAULT true,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## API Endpoints

### Reservations
- `GET /api/reservations` - Get all reservations (authenticated users only)
- `POST /api/reservations` - Create new reservation (supports both authenticated and guest)
- `PUT /api/reservations/:id` - Update reservation
- `GET /api/reservations/available-tables` - Get available tables for specific date/time

### Example API Calls

#### Create Guest Reservation
```javascript
POST /api/reservations
{
  "reservationDate": "2024-01-15",
  "reservationTime": "19:00",
  "guests": 4,
  "tableNumber": 5,
  "specialRequests": "Window table preferred",
  "isGuest": true,
  "customerName": "John Doe",
  "customerPhone": "+1234567890",
  "customerEmail": "john@example.com"
}
```

#### Get Available Tables
```javascript
GET /api/reservations/available-tables?date=2024-01-15&time=19:00&guests=4
```

## Component Architecture

### CustomerWebsite Integration
- Added "Reservations" navigation item
- Integrated ReservationSystem component
- Mobile-responsive navigation updates

### GuestWebsite Integration
- Added "Reservations" navigation item
- Integrated GuestReservation component
- Mobile-responsive navigation updates

### TableSelection Component
- Reusable component for both customer and guest flows
- Real-time API integration with fallback to mock data
- Responsive design with mobile support

## Styling and Design

### Color Scheme
- **Primary**: Chola golden (`chola-golden`)
- **Secondary**: Chola orange (`chola-orange-start`)
- **Success**: Chola success (`chola-success`)
- **Background**: Chola cream (`chola-cream`)

### Responsive Design
- Mobile-first approach
- Tablet and desktop optimizations
- Touch-friendly interface elements

## Security Features

### Guest Reservations
- No authentication required
- Input validation and sanitization
- Rate limiting protection
- Guest data privacy protection

### Authenticated Reservations
- JWT token validation
- User permission checks
- Secure data transmission

## Testing

### Manual Testing Checklist
- [ ] Customer can navigate to reservations
- [ ] Guest can access reservation page
- [ ] Table selection works correctly
- [ ] Form validation functions properly
- [ ] API integration works
- [ ] Mobile responsiveness
- [ ] Guest sign-up prompt appears
- [ ] Reservation confirmation displays

### Test Scenarios
1. **Happy Path**: Complete reservation flow for both customer and guest
2. **Edge Cases**: Invalid dates, unavailable tables, form validation
3. **Mobile Testing**: Touch interactions, responsive layout
4. **API Testing**: Network failures, server errors

## Deployment Notes

### Environment Variables
```env
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=chola_restaurant
JWT_SECRET=your-secret-key
```

### Database Setup
1. Run `database_setup.sql` script
2. Verify all tables are created
3. Check sample data insertion

### Frontend Build
```bash
npm run build
```

### Backend Start
```bash
cd backend
npm start
```

## Future Enhancements

### Planned Features
1. **Email Notifications**: Send confirmation emails to guests
2. **SMS Integration**: Text message confirmations
3. **Calendar Integration**: Export reservations to calendar apps
4. **Waitlist System**: Queue for fully booked times
5. **Table Management**: Admin interface for table configuration
6. **Analytics**: Reservation patterns and insights

### Technical Improvements
1. **Caching**: Redis for table availability caching
2. **Real-time Updates**: WebSocket for live availability
3. **Mobile App**: React Native version
4. **Payment Integration**: Deposit payments for reservations

## Troubleshooting

### Common Issues

#### Tables Not Loading
- Check API endpoint availability
- Verify database connection
- Check network connectivity

#### Form Validation Errors
- Ensure all required fields are filled
- Check date format (YYYY-MM-DD)
- Verify phone number format

#### Mobile Issues
- Test on different screen sizes
- Check touch interactions
- Verify responsive breakpoints

### Debug Mode
Enable debug logging by setting:
```javascript
localStorage.setItem('debug', 'true');
```

## Support

For technical support or feature requests:
1. Check this documentation first
2. Review the code comments
3. Test with sample data
4. Check browser console for errors

## Version History

### v1.0.0 (Current)
- Initial implementation
- Customer and guest reservation systems
- Visual table selection
- Backend API integration
- Mobile responsiveness

---

*This documentation is maintained alongside the codebase and should be updated with any changes to the reservation system.*