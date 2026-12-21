<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class ImageSeeder extends Seeder
{
    /**
     * Copy all images from database/data/images to storage/app/public/images.
     */
    public function run(): void
    {
        $sourcePath = database_path('data/images');
        $disk = Storage::disk('public');

        if (! File::isDirectory($sourcePath)) {
            $this->command?->warn("Source directory not found: {$sourcePath}");

            return;
        }

        $files = File::allFiles($sourcePath);
        $count = 0;

        foreach ($files as $file) {
            $relativePath = 'images/'.str_replace('\\', '/', $file->getRelativePathname());
            $disk->put($relativePath, File::get($file->getPathname()));
            $count++;
        }

        $this->command?->info("Seeded {$count} image(s) to storage/app/public/images.");
    }
}
