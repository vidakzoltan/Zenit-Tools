<?php
/** Fájlátviteli hibák biztonságos, külön is feldolgozható kódokkal. */
declare(strict_types=1);

namespace ZenitTools\FileTransfer;

final class TransferFailure extends \RuntimeException
{
    public readonly string $reason;

    public function __construct(
        public readonly string $operation,
        public readonly int $curlCode = 0,
        public readonly int $replyCode = 0,
        bool $passive = true,
        ?string $reason = null
    ) {
        $this->reason = $reason ?? match (true) {
            $replyCode === 421 => 'closed',
            $curlCode === 67, in_array($replyCode, [530, 532], true) => 'login',
            in_array($curlCode, [51, 60, 83, 90, 91], true) => 'certificate',
            $curlCode === 77 => 'trust',
            $curlCode === 64 => 'encryption',
            in_array($curlCode, [35, 58, 59], true) => 'tls',
            $curlCode === 18, $replyCode === 426 => 'interrupted',
            $replyCode === 425, in_array($curlCode, [10, 12, 13, 14, 15, 30], true),
            in_array($curlCode, [7, 28], true) && in_array($replyCode, [125, 150, 227, 229], true) => 'data',
            $curlCode === 6 => 'resolve',
            $curlCode === 7 => 'connect',
            $curlCode === 28 => 'timeout',
            $curlCode === 9 => 'directory',
            $curlCode === 63 => 'limit',
            $operation === 'delete' => 'delete',
            $operation === 'upload' => 'upload',
            $operation === 'probe' => 'directory',
            in_array($curlCode, [19, 78], true), in_array($replyCode, [450, 550, 553], true)
                => $operation === 'list' ? 'listing' : 'read',
            default => 'transfer',
        };
        $message = match ($this->reason) {
            'closed' => 'Az FTP-kiszolgáló lezárta a kapcsolatot.',
            'login' => 'Sikertelen FTP-belépés. Ellenőrizze a fiók hozzáférését és a belépési adatokat.',
            'certificate' => 'Az FTPS-tanúsítvány vagy a kiszolgálónév ellenőrzése sikertelen.',
            'trust' => 'A hitelesítő tanúsítványok nem olvashatók.',
            'encryption' => 'A kiszolgáló nem fogadta el a titkosított kapcsolatot.',
            'tls' => 'Sikertelen TLS-egyeztetés.',
            'interrupted' => 'Az adatátvitel megszakadt.',
            'data' => $passive ? 'A passzív adatkapcsolat sikertelen. Ellenőrizze az adatportokat.'
                : 'Az aktív adatkapcsolat sikertelen. Próbálja ki a Passzív mód beállítást.',
            'resolve' => 'A kiszolgáló neve nem oldható fel.',
            'connect' => 'A kiszolgáló nem érhető el. Ellenőrizze a címet és a portot.',
            'timeout' => 'Lejárt a fájlátvitel időkorlátja.',
            'directory' => 'A távoli könyvtár nem érhető el. Ellenőrizze az útvonalat és a hozzáférést. A / a gyökeret, a ./ a belépési mappát jelöli.',
            'listing' => 'A könyvtár listázása sikertelen. Ellenőrizze az olvasási jogosultságot.',
            'read' => 'A távoli fájl nem olvasható.',
            'upload' => 'Sikertelen feltöltés. Ellenőrizze az írási jogosultságot.',
            'delete' => 'A fájl törlése sikertelen.',
            'address' => 'Nem engedélyezett FTP-kiszolgálócím.',
            'path' => 'Érvénytelen távoli útvonal.',
            'profile' => 'Érvénytelen FTP-kapcsolati beállítás.',
            'extension' => 'A kiszolgálón hiányzik a PHP cURL kiterjesztés.',
            'limit' => 'A fájl vagy a könyvtárlista mérete túllépi a megengedett korlátot.',
            'readonly' => 'A kapcsolat csak olvasásra használható.',
            default => 'A fájlátvitel sikertelen.',
        };
        $suffix = $curlCode ? ' (cURL '.$curlCode.($replyCode ? ' · FTP '.$replyCode : '').')' : '';
        parent::__construct($message.$suffix, $curlCode);
    }
}
