<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Database;
use App\Response;
use PDO;

class AhorroOrigenController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $sql = 'SELECT id, nombre, tipo, activo, created_at
                FROM ahorros_origenes
                WHERE activo = 1
                ORDER BY tipo ASC, nombre ASC';
        $stmt = $this->db->query($sql);
        Response::json($stmt->fetchAll());
    }
}
