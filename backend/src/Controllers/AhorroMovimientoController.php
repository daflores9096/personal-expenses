<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Database;
use App\Response;
use PDO;

class AhorroMovimientoController
{
    private PDO $db;

    private const TIPOS_VALIDOS = ['ingreso', 'egreso'];

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $sql = 'SELECT m.id, m.fecha, m.tipo, m.titulo, m.detalle, m.monto,
                       m.origen_id, o.nombre AS origen_nombre, o.tipo AS origen_tipo,
                       m.usuario_id, u.username AS usuario_nombre, m.created_at
                FROM ahorros_movimientos m
                INNER JOIN ahorros_origenes o ON o.id = m.origen_id
                LEFT JOIN usuarios u ON u.id = m.usuario_id
                ORDER BY m.fecha DESC, m.id DESC';
        $stmt = $this->db->query($sql);
        Response::json($stmt->fetchAll());
    }

    public function show(int $id): void
    {
        $sql = 'SELECT m.id, m.fecha, m.tipo, m.titulo, m.detalle, m.monto,
                       m.origen_id, o.nombre AS origen_nombre, o.tipo AS origen_tipo,
                       m.usuario_id, u.username AS usuario_nombre, m.created_at
                FROM ahorros_movimientos m
                INNER JOIN ahorros_origenes o ON o.id = m.origen_id
                LEFT JOIN usuarios u ON u.id = m.usuario_id
                WHERE m.id = ?';
        $stmt = $this->db->prepare($sql);
        $stmt->execute([$id]);
        $mov = $stmt->fetch();

        if (!$mov) {
            Response::error('Movimiento no encontrado', 404);
        }

        Response::json($mov);
    }

    public function store(): void
    {
        $data = $this->validate(Response::body());
        $data['usuario_id'] = (int)(Auth::usuarioActual()['sub'] ?? 0) ?: null;

        $stmt = $this->db->prepare(
            'INSERT INTO ahorros_movimientos (fecha, tipo, titulo, detalle, monto, origen_id, usuario_id)
             VALUES (:fecha, :tipo, :titulo, :detalle, :monto, :origen_id, :usuario_id)'
        );
        $stmt->execute($data);

        $this->show((int)$this->db->lastInsertId());
    }

    public function update(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM ahorros_movimientos WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Movimiento no encontrado', 404);
        }

        $data = $this->validate(Response::body());
        $data['id'] = $id;

        $stmt = $this->db->prepare(
            'UPDATE ahorros_movimientos
             SET fecha = :fecha, tipo = :tipo, titulo = :titulo, detalle = :detalle,
                 monto = :monto, origen_id = :origen_id
             WHERE id = :id'
        );
        $stmt->execute($data);

        $this->show($id);
    }

    public function destroy(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM ahorros_movimientos WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Movimiento no encontrado', 404);
        }

        $this->db->prepare('DELETE FROM ahorros_movimientos WHERE id = ?')->execute([$id]);
        Response::json(['mensaje' => 'Movimiento eliminado']);
    }

    private function validate(array $body): array
    {
        $errores = [];

        $fecha = trim((string)($body['fecha'] ?? ''));
        if ($fecha === '' || !$this->esFechaValida($fecha)) {
            $errores['fecha'] = 'La fecha es obligatoria y debe tener formato YYYY-MM-DD';
        }

        $tipo = trim((string)($body['tipo'] ?? ''));
        if (!in_array($tipo, self::TIPOS_VALIDOS, true)) {
            $errores['tipo'] = "El tipo debe ser 'ingreso' o 'egreso'";
        }

        $titulo = trim((string)($body['titulo'] ?? ''));
        if ($titulo === '') {
            $errores['titulo'] = 'La descripción es obligatoria';
        }

        $montoRaw = $body['monto'] ?? null;
        if (!is_numeric($montoRaw) || (float)$montoRaw <= 0) {
            $errores['monto'] = 'El monto debe ser un número mayor a 0';
        }

        $origenId = $body['origen_id'] ?? null;
        if (!is_numeric($origenId) || (int)$origenId <= 0) {
            $errores['origen_id'] = 'El origen es obligatorio';
        } else {
            $chk = $this->db->prepare('SELECT id FROM ahorros_origenes WHERE id = ? AND activo = 1');
            $chk->execute([(int)$origenId]);
            if (!$chk->fetch()) {
                $errores['origen_id'] = 'El origen seleccionado no existe';
            }
        }

        if (!empty($errores)) {
            Response::error('Datos inválidos', 422, ['campos' => $errores]);
        }

        $detalle = trim((string)($body['detalle'] ?? ''));

        return [
            'fecha'     => $fecha,
            'tipo'      => $tipo,
            'titulo'    => $titulo,
            'detalle'   => $detalle === '' ? null : $detalle,
            'monto'     => number_format((float)$montoRaw, 2, '.', ''),
            'origen_id' => (int)$origenId,
        ];
    }

    private function esFechaValida(string $fecha): bool
    {
        $d = \DateTime::createFromFormat('Y-m-d', $fecha);
        return $d && $d->format('Y-m-d') === $fecha;
    }
}
