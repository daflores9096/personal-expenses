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
     * Gastos y traspasos: el usuario ve los suyos; el admin ve el historial completo.
     */
    public function index(): void
    {
        $usuario = Auth::usuarioActual();
        $usuarioId = (int)($usuario['sub'] ?? 0);
        if ($usuarioId <= 0) {
            Response::error('No autenticado', 401);
        }

        $esAdmin = ($usuario['rol'] ?? '') === 'admin';

        if ($esAdmin) {
            $sql = "SELECT * FROM (
                        SELECT 'gasto' AS tipo, g.id, g.fecha, g.titulo AS detalle, g.monto,
                               g.usuario_id, u.username AS usuario_nombre, g.created_at
                        FROM gastos g
                        LEFT JOIN usuarios u ON u.id = g.usuario_id
                        UNION ALL
                        SELECT 'traspaso' AS tipo, t.id, t.fecha, t.detalle, t.monto,
                               t.usuario_id, u.username AS usuario_nombre, t.created_at
                        FROM traspasos t
                        LEFT JOIN usuarios u ON u.id = t.usuario_id
                    ) movimientos
                    ORDER BY fecha DESC, id DESC";
            $stmt = $this->db->query($sql);
            Response::json($stmt->fetchAll());
        }

        $sql = "SELECT * FROM (
                    SELECT 'gasto' AS tipo, g.id, g.fecha, g.titulo AS detalle, g.monto,
                           g.usuario_id, u.username AS usuario_nombre, g.created_at
                    FROM gastos g
                    LEFT JOIN usuarios u ON u.id = g.usuario_id
                    WHERE g.usuario_id = :usuario_id
                    UNION ALL
                    SELECT 'traspaso' AS tipo, t.id, t.fecha, t.detalle, t.monto,
                           t.usuario_id, u.username AS usuario_nombre, t.created_at
                    FROM traspasos t
                    LEFT JOIN usuarios u ON u.id = t.usuario_id
                    WHERE t.usuario_id = :usuario_id2
                ) movimientos
                ORDER BY fecha DESC, id DESC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute(['usuario_id' => $usuarioId, 'usuario_id2' => $usuarioId]);
        Response::json($stmt->fetchAll());
    }
}
