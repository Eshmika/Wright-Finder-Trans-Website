<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // User::factory(10)->create();

        User::firstOrCreate(
            ['email' => 'contact@wrightfindermotors.com'],
            [
                'name' => 'Wright Finder Motors',
                'password' => bcrypt('Wright@1234'),
            ]
        );
        User::firstOrCreate(
            ['email' => 'eshmika2020@gmail.com'],
            [
                'name' => 'Eshmika Hettiarachchi',
                'password' => bcrypt('Eshmika@1234'),
            ]
        );

        $this->call([
            ImageSeeder::class,
        ]);
    }
}
