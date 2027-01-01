<?php

use App\Http\Controllers\Admin\CompanyController;
use App\Http\Controllers\Admin\CompanyW9Controller;
use App\Http\Controllers\Admin\DispatcherController;
use App\Http\Controllers\Admin\DriverController;
use App\Http\Controllers\Admin\InvoiceController;
use App\Http\Controllers\Admin\RegistrationController;
use App\Http\Controllers\Admin\RegistrationReviewController;
use App\Http\Controllers\Admin\VehicleController;
use App\Http\Controllers\Auth\ForcePasswordChangeController;
use App\Http\Controllers\Dispatcher\DispatcherAuthController;
use App\Http\Controllers\Dispatcher\DispatcherPasswordResetController;
use App\Http\Controllers\Dispatcher\DispatcherPortalController;
use App\Http\Controllers\Driver\DriverAuthController;
use App\Http\Controllers\Driver\DriverPasswordResetController;
use App\Http\Controllers\Driver\DriverPortalController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicUpload\DocumentUploadController;
use App\Http\Controllers\PublicUpload\PublicW9Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Client side: Maintenance page only
Route::get('/', function () {
    return Inertia::render('Maintenance');
})->name('home');

// Public secure document upload link (for owners & drivers sent a link by Admin)
Route::get('/upload-documents/{token}', [DocumentUploadController::class, 'show'])
    ->name('public.document-upload.show');
Route::post('/upload-documents/{token}', [DocumentUploadController::class, 'upload'])
    ->name('public.document-upload.upload');

// Public digital IRS Form W-9 (Rev. March 2024) fill & e-sign link
Route::get('/w9/{token}', [PublicW9Controller::class, 'show'])->name('public.w9.show');
Route::post('/w9/{token}', [PublicW9Controller::class, 'submit'])->name('public.w9.submit');

// Public shareable Dynamic Invoice link (PDF Download, Print, Share)
Route::get('/invoices/share/{token}', [InvoiceController::class, 'publicShare'])
    ->name('public.invoices.share');

// Forced password change for temporary passwords on first login
Route::middleware('auth')->group(function () {
    Route::get('/force-password-change', [ForcePasswordChangeController::class, 'show'])
        ->name('password.force-change.show');
    Route::post('/force-password-change', [ForcePasswordChangeController::class, 'update'])
        ->name('password.force-change.update');
});

// Admin & Dispatcher side (Drivers strictly redirected to Driver Portal)
Route::get('/dashboard', function (Request $request) {
    if ($request->user()?->isDriver()) {
        return redirect()->route('driver.portal.index');
    }

    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware(['auth', 'role:admin,dispatcher'])->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::post('/profile/wft-company', [ProfileController::class, 'updateWftCompany'])->name('profile.wft-company.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::prefix('admin')->name('admin.')->group(function () {
        // Registration Center & Drafts
        Route::get('/registration', [RegistrationController::class, 'index'])->name('registration.index');
        Route::get('/registration/check-usdot', [RegistrationController::class, 'checkUsdot'])->name('registration.check-usdot');
        Route::post('/registration/drafts', [RegistrationController::class, 'saveDraft'])->name('registration.drafts.save');
        Route::delete('/registration/drafts/{draft}', [RegistrationController::class, 'deleteDraft'])->name('registration.drafts.delete');

        // 1-4. Registration Flows
        Route::get('/registration/business', [RegistrationController::class, 'businessCreate'])->name('registration.business.create');
        Route::post('/registration/business', [RegistrationController::class, 'businessStore'])->name('registration.business.store');
        Route::get('/registration/driver', [RegistrationController::class, 'driverCreate'])->name('registration.driver.create');
        Route::post('/registration/driver', [RegistrationController::class, 'driverStore'])->name('registration.driver.store');
        Route::get('/registration/wft', [RegistrationController::class, 'wftCreate'])->name('registration.wft.create');
        Route::post('/registration/wft', [RegistrationController::class, 'wftStore'])->name('registration.wft.store');
        Route::get('/registration/dispatcher', [RegistrationController::class, 'dispatcherCreate'])->name('registration.dispatcher.create');
        Route::post('/registration/dispatcher', [RegistrationController::class, 'dispatcherStore'])->name('registration.dispatcher.store');
        Route::post('/registration/dispatcher/quick', [RegistrationController::class, 'dispatcherQuickStore'])->name('registration.dispatcher.quick');

        // Admin Registration Review & Approval Queue
        Route::get('/registration/reviews', [RegistrationReviewController::class, 'index'])->name('registration.reviews.index');
        Route::post('/registration/reviews/{submission}/approve', [RegistrationReviewController::class, 'approve'])->name('registration.reviews.approve');
        Route::post('/registration/reviews/{submission}/reject', [RegistrationReviewController::class, 'reject'])->name('registration.reviews.reject');
        Route::post('/registration/reviews/{submission}/request-info', [RegistrationReviewController::class, 'requestMissingInfo'])->name('registration.reviews.request-info');

        // Company Profile, Logo, Document Review, Vehicles & Owner-Driver Link
        Route::get('/companies/{company}', [CompanyController::class, 'show'])->name('companies.show');
        Route::post('/companies/{company}/logo', [CompanyController::class, 'uploadLogo'])->name('companies.logo.upload');
        Route::post('/companies/{company}/documents', [CompanyController::class, 'uploadDocument'])->name('companies.documents.upload');
        Route::patch('/companies/{company}/documents/{document}/review', [CompanyController::class, 'reviewDocument'])->name('companies.documents.review');
        Route::post('/companies/{company}/upload-link', [CompanyController::class, 'sendUploadLink'])->name('companies.upload-link');
        Route::post('/companies/{company}/vehicles', [CompanyController::class, 'storeVehicle'])->name('companies.vehicles.store');
        Route::post('/companies/{company}/link-owner-driver', [CompanyController::class, 'linkOwnerAsDriver'])->name('companies.link-owner-driver');

        // Digital IRS Form W-9 (Rev. March 2024) — Send, Fill, Review, Approve, Export A4 PDF & Upload to Google Drive
        Route::post('/companies/{company}/w9/send', [CompanyW9Controller::class, 'send'])->name('companies.w9.send');
        Route::get('/companies/{company}/w9/editor', [CompanyW9Controller::class, 'show'])->name('companies.w9.editor');
        Route::post('/companies/{company}/w9/save', [CompanyW9Controller::class, 'save'])->name('companies.w9.save');
        Route::get('/companies/{company}/w9/{w9}', [CompanyW9Controller::class, 'show'])->name('companies.w9.show');
        Route::post('/companies/{company}/w9/{w9}/approve', [CompanyW9Controller::class, 'approve'])->name('companies.w9.approve');
        Route::post('/companies/{company}/w9/{w9}/reject', [CompanyW9Controller::class, 'reject'])->name('companies.w9.reject');
        Route::get('/companies/{company}/w9/{w9}/pdf', [CompanyW9Controller::class, 'exportPdf'])->name('companies.w9.pdf');

        // Driver Management Dashboard & Full Driver Profile
        Route::get('/drivers', [DriverController::class, 'index'])->name('drivers.index');
        Route::get('/drivers/{driver}', [DriverController::class, 'show'])->name('drivers.show');
        Route::patch('/drivers/{driver}', [DriverController::class, 'update'])->name('drivers.update');
        Route::delete('/drivers/{driver}', [DriverController::class, 'destroy'])->name('drivers.destroy');
        Route::patch('/drivers/{driver}/status', [DriverController::class, 'updateStatus'])->name('drivers.status');
        Route::patch('/drivers/{driver}/availability', [DriverController::class, 'updateAvailability'])->name('drivers.availability');
        Route::post('/drivers/{driver}/portal-account', [DriverController::class, 'managePortalAccount'])->name('drivers.portal-account');
        Route::patch('/drivers/{driver}/company', [DriverController::class, 'linkCompany'])->name('drivers.link-company');
        Route::post('/drivers/{driver}/assign-vehicle', [DriverController::class, 'assignVehicle'])->name('drivers.assign-vehicle');
        Route::post('/drivers/{driver}/unassign-vehicle', [DriverController::class, 'unassignVehicle'])->name('drivers.unassign-vehicle');
        Route::post('/drivers/{driver}/payment', [DriverController::class, 'storePaymentSetup'])->name('drivers.payment.store');
        Route::post('/drivers/{driver}/documents', [DriverController::class, 'uploadDocument'])->name('drivers.documents.upload');
        Route::patch('/drivers/{driver}/documents/{document}/review', [DriverController::class, 'reviewDocument'])->name('drivers.documents.review');
        Route::post('/drivers/{driver}/upload-link', [DriverController::class, 'sendUploadLink'])->name('drivers.upload-link');
        Route::post('/drivers/{driver}/loads', [DriverController::class, 'storeLoad'])->name('drivers.loads.store');
        Route::patch('/loads/{load}/status', [DriverController::class, 'updateLoadStatus'])->name('loads.status');
        Route::post('/drivers/{driver}/expenses', [DriverController::class, 'storeExpense'])->name('drivers.expenses.store');
        Route::post('/drivers/{driver}/messages', [DriverController::class, 'replyMessage'])->name('drivers.messages.store');

        // Dynamic 3-Arrangement Invoice System
        Route::get('/invoices', [InvoiceController::class, 'index'])->name('invoices.index');
        Route::post('/invoices', [InvoiceController::class, 'store'])->name('invoices.store');
        Route::get('/invoices/{invoice}', [InvoiceController::class, 'show'])->name('invoices.show');
        Route::patch('/invoices/{invoice}/payment', [InvoiceController::class, 'updatePaymentStatus'])->name('invoices.payment');

        // Vehicles & Trailers Fleet Directory
        Route::get('/vehicles', [VehicleController::class, 'index'])->name('vehicles.index');
        Route::post('/vehicles', [VehicleController::class, 'store'])->name('vehicles.store');
        Route::get('/vehicles/{vehicle}', [VehicleController::class, 'show'])->name('vehicles.show');
        Route::patch('/vehicles/{vehicle}/status', [VehicleController::class, 'updateStatus'])->name('vehicles.status');
        Route::post('/vehicles/{vehicle}/financial-records', [VehicleController::class, 'storeFinancialRecord'])->name('vehicles.financial-records.store');
        Route::post('/vehicles/{vehicle}/trailers', [VehicleController::class, 'storeTrailer'])->name('vehicles.trailers.store');
        Route::post('/trailers/{trailer}/financial-records', [VehicleController::class, 'storeTrailerFinancialRecord'])->name('trailers.financial-records.store');

        // Dispatchers Directory & Unified Profile + Access Authorization
        Route::get('/dispatchers', [DispatcherController::class, 'index'])->name('dispatchers.index');
        Route::get('/dispatchers/{dispatcher}', [DispatcherController::class, 'show'])->name('dispatchers.show');
        Route::patch('/dispatchers/{dispatcher}', [DispatcherController::class, 'update'])->name('dispatchers.update');
        Route::delete('/dispatchers/{dispatcher}', [DispatcherController::class, 'destroy'])->name('dispatchers.destroy');
        Route::patch('/dispatchers/{dispatcher}/status', [DispatcherController::class, 'updateStatus'])->name('dispatchers.status');
        Route::patch('/dispatchers/{dispatcher}/permissions', [DispatcherController::class, 'updatePermissions'])->name('dispatchers.permissions');
        Route::post('/dispatchers/{dispatcher}/account', [DispatcherController::class, 'manageAccount'])->name('dispatchers.account');
        Route::post('/dispatchers/{dispatcher}/payment-agreements', [DispatcherController::class, 'storePaymentAgreement'])->name('dispatchers.payment-agreements.store');
        Route::post('/dispatchers/{dispatcher}/assignments', [DispatcherController::class, 'storeAssignment'])->name('dispatchers.assignments.store');
        Route::patch('/dispatchers/{dispatcher}/assignments/{assignment}/end', [DispatcherController::class, 'endAssignment'])->name('dispatchers.assignments.end');
    });
});

// Dedicated Driver Portal Authentication & Portal (completely independent of Admin accounts!)
Route::prefix('driver')->group(function () {
    Route::get('/login', [DriverAuthController::class, 'showLogin'])->name('driver.login');
    Route::post('/login', [DriverAuthController::class, 'login'])->name('driver.login.store');
    Route::get('/forgot-password', [DriverPasswordResetController::class, 'showForgot'])->name('driver.password.request');
    Route::post('/forgot-password', [DriverPasswordResetController::class, 'sendResetLink'])->name('driver.password.email');
    Route::get('/reset-password/{token}', [DriverPasswordResetController::class, 'showReset'])->name('driver.password.reset');
    Route::post('/reset-password', [DriverPasswordResetController::class, 'reset'])->name('driver.password.store');

    Route::middleware('driver.auth')->group(function () {
        Route::get('/change-password', [DriverAuthController::class, 'showForcePasswordChange'])
            ->name('driver.password.force-change.show');
        Route::post('/change-password', [DriverAuthController::class, 'updateForcePasswordChange'])
            ->name('driver.password.force-change.update');
        Route::post('/logout', [DriverAuthController::class, 'logout'])->name('driver.logout');

        Route::name('driver.portal.')->group(function () {
            Route::get('/portal', [DriverPortalController::class, 'index'])->name('index');
            Route::patch('/portal/profile', [DriverPortalController::class, 'updateProfile'])->name('profile.update');
            Route::post('/portal/credentials', [DriverPortalController::class, 'updateCredentials'])->name('credentials');
            Route::post('/portal/documents', [DriverPortalController::class, 'uploadDocument'])->name('documents.upload');
            Route::post('/portal/expenses', [DriverPortalController::class, 'storeExpense'])->name('expenses.store');
            Route::get('/portal/invoices/{invoice}', [DriverPortalController::class, 'showInvoice'])->name('invoices.show');
            Route::post('/portal/messages', [DriverPortalController::class, 'sendMessage'])->name('messages.store');
            Route::post('/portal/notifications/read', [DriverPortalController::class, 'markNotificationsRead'])->name('notifications.read');
        });
    });
});

// Dedicated Dispatcher Portal Authentication & Portal (completely independent of Admin & Driver accounts!)
Route::prefix('dispatcher')->group(function () {
    Route::get('/login', [DispatcherAuthController::class, 'showLogin'])->name('dispatcher.login');
    Route::post('/login', [DispatcherAuthController::class, 'login'])->name('dispatcher.login.store');
    Route::get('/forgot-password', [DispatcherPasswordResetController::class, 'showForgot'])->name('dispatcher.password.request');
    Route::post('/forgot-password', [DispatcherPasswordResetController::class, 'sendResetLink'])->name('dispatcher.password.email');
    Route::get('/reset-password/{token}', [DispatcherPasswordResetController::class, 'showReset'])->name('dispatcher.password.reset');
    Route::post('/reset-password', [DispatcherPasswordResetController::class, 'reset'])->name('dispatcher.password.store');

    Route::middleware('dispatcher.auth')->group(function () {
        Route::get('/change-password', [DispatcherAuthController::class, 'showForcePasswordChange'])
            ->name('dispatcher.password.force-change.show');
        Route::post('/change-password', [DispatcherAuthController::class, 'updateForcePasswordChange'])
            ->name('dispatcher.password.force-change.update');
        Route::post('/logout', [DispatcherAuthController::class, 'logout'])->name('dispatcher.logout');

        Route::name('dispatcher.portal.')->group(function () {
            Route::get('/portal', [DispatcherPortalController::class, 'index'])->name('index');
            Route::patch('/portal/profile', [DispatcherPortalController::class, 'updateProfile'])->name('profile.update');
            Route::post('/portal/credentials', [DispatcherPortalController::class, 'updateCredentials'])->name('credentials');
            Route::post('/portal/loads', [DispatcherPortalController::class, 'storeLoad'])->name('loads.store');
            Route::patch('/portal/loads/{load}/status', [DispatcherPortalController::class, 'updateLoadStatus'])->name('loads.status');
        });
    });
});

require __DIR__ . '/auth.php';

// Creative 404 fallback page
Route::fallback(function (Request $request) {
    return Inertia::render('Errors/NotFound')
        ->toResponse($request)
        ->setStatusCode(404);
});
