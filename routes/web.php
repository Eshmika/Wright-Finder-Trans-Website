<?php

use App\Http\Controllers\ProfileController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// Client side: Maintenance page only
Route::get('/', function () {
    return Inertia::render('Maintenance');
})->name('home');

// Admin side
Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';

// Creative 404 fallback page
Route::fallback(function (Request $request) {
    return Inertia::render('Errors/NotFound')
        ->toResponse($request)
        ->setStatusCode(404);
});
