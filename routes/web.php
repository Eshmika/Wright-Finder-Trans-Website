<?php

use App\Http\Controllers\Admin\CompanyController;
use App\Http\Controllers\Admin\DriverController;
use App\Http\Controllers\Admin\RegistrationController;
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

    // Registration Module
    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('/registration', [RegistrationController::class, 'index'])->name('registration.index');
        Route::get('/registration/check-usdot', [RegistrationController::class, 'checkUsdot'])->name('registration.check-usdot');

        // 1. Register a Trucking Business
        Route::get('/registration/business', [RegistrationController::class, 'businessCreate'])->name('registration.business.create');
        Route::post('/registration/business', [RegistrationController::class, 'businessStore'])->name('registration.business.store');

        // 2. Register as a Driver
        Route::get('/registration/driver', [RegistrationController::class, 'driverCreate'])->name('registration.driver.create');
        Route::post('/registration/driver', [RegistrationController::class, 'driverStore'])->name('registration.driver.store');

        // 3 & 4. WFT & Dispatcher (next phase)
        Route::get('/registration/wft', [RegistrationController::class, 'wftCreate'])->name('registration.wft.create');
        Route::get('/registration/dispatcher', [RegistrationController::class, 'dispatcherCreate'])->name('registration.dispatcher.create');

        // Company Profile & Document Review
        Route::get('/companies/{company}', [CompanyController::class, 'show'])->name('companies.show');
        Route::post('/companies/{company}/documents', [CompanyController::class, 'uploadDocument'])->name('companies.documents.upload');
        Route::patch('/companies/{company}/documents/{document}/review', [CompanyController::class, 'reviewDocument'])->name('companies.documents.review');
        Route::post('/companies/{company}/upload-link', [CompanyController::class, 'sendUploadLink'])->name('companies.upload-link');
        Route::post('/companies/{company}/vehicles', [CompanyController::class, 'storeVehicle'])->name('companies.vehicles.store');

        // Driver Profile, Vehicle Assignment & Payment History
        Route::get('/drivers/{driver}', [DriverController::class, 'show'])->name('drivers.show');
        Route::patch('/drivers/{driver}/company', [DriverController::class, 'linkCompany'])->name('drivers.link-company');
        Route::post('/drivers/{driver}/assign-vehicle', [DriverController::class, 'assignVehicle'])->name('drivers.assign-vehicle');
        Route::post('/drivers/{driver}/unassign-vehicle', [DriverController::class, 'unassignVehicle'])->name('drivers.unassign-vehicle');
        Route::post('/drivers/{driver}/payment', [DriverController::class, 'storePaymentSetup'])->name('drivers.payment.store');
        Route::post('/drivers/{driver}/documents', [DriverController::class, 'uploadDocument'])->name('drivers.documents.upload');
        Route::patch('/drivers/{driver}/documents/{document}/review', [DriverController::class, 'reviewDocument'])->name('drivers.documents.review');
        Route::post('/drivers/{driver}/upload-link', [DriverController::class, 'sendUploadLink'])->name('drivers.upload-link');
    });
});

require __DIR__.'/auth.php';

// Creative 404 fallback page
Route::fallback(function (Request $request) {
    return Inertia::render('Errors/NotFound')
        ->toResponse($request)
        ->setStatusCode(404);
});
