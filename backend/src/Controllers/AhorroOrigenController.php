<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\Database;
use App\Response;
use PDO;
use PDOException;

class AhorroOrigenController
{
    private PDO $db;

    private const TIPOS_VALIDOS = ['digital', 'fisico'];

    public function __construct()
    {
        $this->db = Database::getConnection();
    }

    public function index(): void
    {
        $usuario = Auth::usuarioActual();
        $incluirInactivos = isset($_GET['todos']) && ($usuario['rol'] ?? '') === 'admin';

        $sql = 'SELECT id, nombre, tipo, activo, created_at FROM ahorros_origenes';
        if (!$incluirInactivos) {
            $sql .= ' WHERE activo = 1';
        }
        $sql .= ' ORDER BY tipo ASC, nombre ASC, id ASC';

        $stmt = $this->db->query($sql);
        Response::json($stmt->fetchAll());
    }

    public function show(int $id): void
    {
        $stmt = $this->db->prepare(
            'SELECT id, nombre, tipo, activo, created_at FROM ahorros_origenes WHERE id = ?'
        );
        $stmt->execute([$id]);
        $origen = $stmt->fetch();

        if (!$origen) {
            Response::error('Origen no encontrado', 404);
        }

        Response::json($origen);
    }

    public function store(): void
    {
        $data = $this->validate(Response::body());

        try {
            $stmt = $this->db->prepare(
                'INSERT INTO ahorros_origenes (nombre, tipo, activo) VALUES (:nombre, :tipo, :activo)'
            );
            $stmt->execute($data);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                Response::error('Ya existe un origen con ese nombre', 409);
            }
            throw $e;
        }

        $this->show((int)$this->db->lastInsertId());
    }

    public function update(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM ahorros_origenes WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Origen no encontrado', 404);
        }

        $data = $this->validate(Response::body());
        $data['id'] = $id;

        try {
            $stmt = $this->db->prepare(
                'UPDATE ahorros_origenes
                 SET nombre = :nombre, tipo = :tipo, activo = :activo
                 WHERE id = :id'
            );
            $stmt->execute($data);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                Response::error('Ya existe un origen con ese nombre', 409);
            }
            throw $e;
        }

        $this->show($id);
    }

    public function destroy(int $id): void
    {
        $exists = $this->db->prepare('SELECT id FROM ahorros_origenes WHERE id = ?');
        $exists->execute([$id]);
        if (!$exists->fetch()) {
            Response::error('Origen no encontrado', 404);
        }

        // Desactivar en lugar de borrar si tiene movimientos asociados.
        $chk = $this->db->prepare('SELECT id FROM ahorros_movimientos WHERE origen_id = ? LIMIT 1');
        $chk->execute([$id]);
        if ($chk->fetch()) {
            $this->db->prepare('UPDATE ahorros_origenes SET activo = 0 WHERE id = ?')->execute([$id]);
            Response::json(['mensaje' => 'Origen desactivado (tiene movimientos asociados)']);
            return;
        }

        $this->db->prepare('DELETE FROM ahorros_origenes WHERE id = ?')->execute([$id]);
        Response::json(['mensaje' => 'Origen eliminado']);
    }

    private function validate(array $body): array
    {
        $nombre = trim((string)($body['nombre'] ?? ''));
        if ($nombre === '') {
            Response::error('El nombre es obligatorio', 422);
        }

        $tipo = trim((string)($body['tipo'] ?? ''));
        if (!in_array($tipo, self::TIPOS_VALIDOS, true)) {
            Response::error("El tipo debe ser 'digital' o 'fisico'", 422);
        }

        $activo = isset($body['activo']) ? (int)(bool)$body['activo'] : 1;

        return [
            'nombre' => $nombre,
            'tipo'   => $tipo,
            'activo' => $activo,
        ];
    }
}
