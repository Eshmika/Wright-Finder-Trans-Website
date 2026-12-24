<?php

use App\Http\Controllers\Admin\CompanyController;
use App\Http\Controllers\Admin\DispatcherController;
use App\Http\Controllers\Admin\DriverController;
use App\Http\Controllers\Admin\RegistrationController;
use App\Http\Controllers\Admin\RegistrationReviewController;
use App\Http\Controllers\Admin\VehicleController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicUpload\DocumentUploadController;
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

// Admin side
Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // Admin Modules
    Route::prefix('admin')->name('admin.')->group(function () {
        // Registration Center & Drafts
        Route::get('/registration', [RegistrationController::class, 'index'])->name('registration.index');
        Route::get('/registration/check-usdot', [RegistrationController::class, 'checkUsdot'])->name('registration.check-usdot');
        Route::post('/registration/drafts', [RegistrationController::class, 'saveDraft'])->name('registration.drafts.save');
        Route::delete('/registration/drafts/{draft}', [RegistrationController::class, 'deleteDraft'])->name('registration.drafts.delete');

        // 1. Register a Trucking Business (6-step flow: Info -> Docs -> Vehicles -> Drivers -> Payment Options -> Review)
        Route::get('/registration/business', [RegistrationController::class, 'businessCreate'])->name('registration.business.create');
        Route::post('/registration/business', [RegistrationController::class, 'businessStore'])->name('registration.business.store');

        // 2. Register as a Driver
        Route::get('/registration/driver', [RegistrationController::class, 'driverCreate'])->name('registration.driver.create');
        Route::post('/registration/driver', [RegistrationController::class, 'driverStore'])->name('registration.driver.store');

        // 3. Register with WFT (My Own Vehicle | WFT Vehicle + Driver | WFT Vehicle Only)
        Route::get('/registration/wft', [RegistrationController::class, 'wftCreate'])->name('registration.wft.create');
        Route::post('/registration/wft', [RegistrationController::class, 'wftStore'])->name('registration.wft.store');

        // 4. Register as a Dispatcher
        Route::get('/registration/dispatcher', [RegistrationController::class, 'dispatcherCreate'])->name('registration.dispatcher.create');
        Route::post('/registration/dispatcher', [RegistrationController::class, 'dispatcherStore'])->name('registration.dispatcher.store');

        // Admin Registration Review & Approval Queue
        Route::get('/registration/reviews', [RegistrationReviewController::class, 'index'])->name('registration.reviews.index');
        Route::post('/registration/reviews/{submission}/approve', [RegistrationReviewController::class, 'approve'])->name('registration.reviews.approve');
        Route::post('/registration/reviews/{submission}/reject', [RegistrationReviewController::class, 'reject'])->name('registration.reviews.reject');
        Route::post('/registration/reviews/{submission}/request-info', [RegistrationReviewController::class, 'requestMissingInfo'])->name('registration.reviews.request-info');

        // Company Profile, Document Review, Vehicles & Owner-Driver Link
        Route::get('/companies/{company}', [CompanyController::class, 'show'])->name('companies.show');
        Route::post('/companies/{company}/documents', [CompanyController::class, 'uploadDocument'])->name('companies.documents.upload');
        Route::patch('/companies/{company}/documents/{document}/review', [CompanyController::class, 'reviewDocument'])->name('companies.documents.review');
        Route::post('/companies/{company}/upload-link', [CompanyController::class, 'sendUploadLink'])->name('companies.upload-link');
        Route::post('/companies/{company}/vehicles', [CompanyController::class, 'storeVehicle'])->name('companies.vehicles.store');
        Route::post('/companies/{company}/link-owner-driver', [CompanyController::class, 'linkOwnerAsDriver'])->name('companies.link-owner-driver');

        // Driver Profile, Vehicle Assignment & Effective-Dated Payment History
        Route::get('/drivers/{driver}', [DriverController::class, 'show'])->name('drivers.show');
        Route::patch('/drivers/{driver}/company', [DriverController::class, 'linkCompany'])->name('drivers.link-company');
        Route::post('/drivers/{driver}/assign-vehicle', [DriverController::class, 'assignVehicle'])->name('drivers.assign-vehicle');
        Route::post('/drivers/{driver}/unassign-vehicle', [DriverController::class, 'unassignVehicle'])->name('drivers.unassign-vehicle');
        Route::post('/drivers/{driver}/payment', [DriverController::class, 'storePaymentSetup'])->name('drivers.payment.store');
        Route::post('/drivers/{driver}/documents', [DriverController::class, 'uploadDocument'])->name('drivers.documents.upload');
        Route::patch('/drivers/{driver}/documents/{document}/review', [DriverController::class, 'reviewDocument'])->name('drivers.documents.review');
        Route::post('/drivers/{driver}/upload-link', [DriverController::class, 'sendUploadLink'])->name('drivers.upload-link');

        // Vehicles & Trailers Fleet Directory + Separate Financial Histories
        Route::get('/vehicles', [VehicleController::class, 'index'])->name('vehicles.index');
        Route::post('/vehicles', [VehicleController::class, 'store'])->name('vehicles.store');
        Route::get('/vehicles/{vehicle}', [VehicleController::class, 'show'])->name('vehicles.show');
        Route::patch('/vehicles/{vehicle}/status', [VehicleController::class, 'updateStatus'])->name('vehicles.status');
        Route::post('/vehicles/{vehicle}/financial-records', [VehicleController::class, 'storeFinancialRecord'])->name('vehicles.financial-records.store');
        Route::post('/vehicles/{vehicle}/trailers', [VehicleController::class, 'storeTrailer'])->name('vehicles.trailers.store');
        Route::post('/trailers/{trailer}/financial-records', [VehicleController::class, 'storeTrailerFinancialRecord'])->name('trailers.financial-records.store');

        // Dispatchers Directory, Access Control, Assignments & Separate Effective-Dated Pay
        Route::get('/dispatchers', [DispatcherController::class, 'index'])->name('dispatchers.index');
        Route::get('/dispatchers/{dispatcher}', [DispatcherController::class, 'show'])->name('dispatchers.show');
        Route::patch('/dispatchers/{dispatcher}/permissions', [DispatcherController::class, 'updatePermissions'])->name('dispatchers.permissions');
        Route::post('/dispatchers/{dispatcher}/account', [DispatcherController::class, 'manageAccount'])->name('dispatchers.account');
        Route::post('/dispatchers/{dispatcher}/payment-agreements', [DispatcherController::class, 'storePaymentAgreement'])->name('dispatchers.payment-agreements.store');
        Route::post('/dispatchers/{dispatcher}/assignments', [DispatcherController::class, 'storeAssignment'])->name('dispatchers.assignments.store');
        Route::patch('/dispatchers/{dispatcher}/assignments/{assignment}/end', [DispatcherController::class, 'endAssignment'])->name('dispatchers.assignments.end');
    });
});

require __DIR__.'/auth.php';

// Creative 404 fallback page
Route::fallback(function (Request $request) {
    return Inertia::render('Errors/NotFound')
        ->toResponse($request)
        ->setStatusCode(404);
});
