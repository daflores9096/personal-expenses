<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Database;
use App\Response;
use PDO;

class TraspasoController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $sql = 'SELECT t.id, t.fecha, t.detalle, t.monto,
                       t.usuario_id, u.username AS usuario_nombre, t.created_at
                FROM traspasos t
                LEFT JOIN usuarios u ON u.id = t.usuario_id
                ORDER BY t.fecha DESC, t.id DESC';
        $stmt = $this->db->query($sql);
        Response::json($stmt->fetchAll());
    }

    public function show(int $id): void
    {
        $sql = 'SELECT t.id, t.fecha, t.detalle, t.monto,
                       t.usuario_id, u.username AS usuario_nombre, t.created_at
                FROM traspasos t
                LEFT JOIN usuarios u ON u.id = t.usuario_id
                WHERE t.id = ?';
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$id]);
        $traspaso = $stmt->fetch();

        if (!$traspaso) {
            Response::error('Traspaso no encontrado', 404);
        }

        Response::json($traspaso);
    }

    public function store(): void
    {
        $data = $this->validate(Response::body());
        $data['usuario_id'] = (int)(Auth::usuarioActual()['sub'] ?? 0) ?: null;

        $stmt = $this->db->prepare(
            'INSERT INTO traspasos (fecha, detalle, monto, usuario_id)
             VALUES (:fecha, :detalle, :monto, :usuario_id)'
        );
        $stmt->execute($data);

        $this->show((int)$this->db->lastInsertId());
    }

    public function update(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM traspasos WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Traspaso no encontrado', 404);
        }

        $data = $this->validate(Response::body());
        $data['id'] = $id;

        $stmt = $this->db->prepare(
            'UPDATE traspasos
             SET fecha = :fecha, detalle = :detalle, monto = :monto
             WHERE id = :id'
        );
        $stmt->execute($data);

        $this->show($id);
    }

    public function destroy(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM traspasos WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Traspaso no encontrado', 404);
        }

        $this->db->prepare('DELETE FROM traspasos WHERE id = ?')->execute([$id]);
        Response::json(['mensaje' => 'Traspaso eliminado']);
    }

    private function validate(array $body): array
    {
        $errores = [];

        $fecha = trim((string)($body['fecha'] ?? ''));
        if ($fecha === '' || !$this->esFechaValida($fecha)) {
            $errores['fecha'] = 'La fecha es obligatoria y debe tener formato YYYY-MM-DD';
        }

        $detalle = trim((string)($body['detalle'] ?? ''));
        if ($detalle === '') {
            $errores['detalle'] = 'El detalle es obligatorio';
        }

        $montoRaw = $body['monto'] ?? null;
        if (!is_numeric($montoRaw) || (float)$montoRaw <= 0) {
            $errores['monto'] = 'El monto debe ser un número mayor a 0';
        }

        if (!empty($errores)) {
            Response::error('Datos inválidos', 422, ['campos' => $errores]);
        }

        return [
            'fecha'   => $fecha,
            'detalle' => $detalle,
            'monto'   => number_format((float)$montoRaw, 2, '.', ''),
        ];
    }

    private function esFechaValida(string $fecha): bool
    {
        $d = \DateTime::createFromFormat('Y-m-d', $fecha);
        return $d && $d->format('Y-m-d') === $fecha;
    }
}
