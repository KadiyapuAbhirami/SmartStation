# EduPrint Hub - Node.js Backend Implementation

## TODO List

### Phase 1: Project Setup
- [ ] Create package.json with dependencies
- [ ] Create server.js (main entry point)
- [ ] Create config files

### Phase 2: Database Models (models folder)
- [ ] Create User model (faculty, student, admin roles)
- [ ] Create Subject model
- [ ] Create Material model (PDF files info)
- [ ] Create GeneratedMaterial model (AI-generated content)

### Phase 3: Controllers (controllers folder)
- [ ] Create authController - user authentication
- [ ] Create materialController - PDF upload handling
- [ ] Create materialGenerationController - PDF text extraction & AI generation
- [ ] Create approvalController - approve/reject materials

### Phase 4: Routes (routes folder)
- [ ] Create authRoutes - authentication endpoints
- [ ] Create materialRoutes - material CRUD endpoints
- [ ] Create approvalRoutes - approval endpoints
- [ ] Create studentRoutes - student view endpoints
- [ ] Create adminRoutes - xerox admin endpoints

### Phase 5: Middleware & Utilities
- [ ] Create auth middleware
- [ ] Create file upload middleware (multer)
- [ ] Create PDF text extraction utility

### Phase 6: Documentation
- [ ] Create API documentation
- [ ] Create README with setup instructions

## Implementation Order
1. package.json
2. server.js
3. config/db.js
4. models/
5. controllers/
6. routes/
7. middleware/
8. utils/
