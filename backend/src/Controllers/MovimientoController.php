<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Database;
use App\Response;
use PDO;

class MovimientoController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    /**
     * Gastos y traspasos registrados por el usuario autenticado.
     */
    public function index(): void
    {
        $usuarioId = (int)(Auth::usuarioActual()['sub'] ?? 0);
        if ($usuarioId <= 0) {
            Response::error('No autenticado', 401);
        }

        $sql = "SELECT * FROM (
                    SELECT 'gasto' AS tipo, g.id, g.fecha, g.titulo AS detalle, g.monto, g.created_at
                    FROM gastos g
                    WHERE g.usuario_id = :usuario_id
                    UNION ALL
                    SELECT 'traspaso' AS tipo, t.id, t.fecha, t.detalle, t.monto, t.created_at
                    FROM traspasos t
                    WHERE t.usuario_id = :usuario_id2
                ) movimientos
                ORDER BY fecha DESC, id DESC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute(['usuario_id' => $usuarioId, 'usuario_id2' => $usuarioId]);
        Response::json($stmt->fetchAll());
    }
}
