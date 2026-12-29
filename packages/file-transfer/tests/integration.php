<?php
/** Elkülönített próba két eltérő mappakezdettel és azonos fájlnevekkel. */
declare(strict_types=1);

use ZenitTools\FileTransfer\FtpStorage;
use ZenitTools\FileTransfer\TransferFailure;

require __DIR__.'/contract.php';

function storage(string $root, bool $write = false, bool $passive = true): FtpStorage
{
    global $argv;
    return new FtpStorage('127.0.0.1', (int)$argv[1], 'fixture', getenv('TEST_FTP_PASSWORD'),
        $root, (bool)$argv[2], $passive, 6, false, $write);
}

if (isset($argv[3])) {
    rejected(fn()=>storage('/shared')->names(), 'certificate');
    echo "Untrusted certificate rejected\n";
    exit;
}
$reader = storage('/shared');
$reader->probe();
for ($index=0; $index<5; ++$index) {
    checkTransfer($reader->names() === ['sample.txt'], 'names');
}
checkTransfer($reader->read('sample.txt', 6) === 'shared', 'absolute');
checkTransfer(storage('./shared')->read('sample.txt', 20) === 'start/shared', 'relative');
checkTransfer(storage('./', false, false)->read('sample.txt', 10) === 'start', 'active');
checkTransfer($reader->entries()[0]['size'] === 6, 'metadata');
checkTransfer(storage('/legacy')->entries()[0]['name'] === 'sample.txt', 'legacy list');
rejected(fn()=>$reader->read('sample.txt', 5), 'limit');
rejected(fn()=>storage('/absent', true)->probe(), 'directory');
try {
    storage('/')->names();
    throw new LogicException('Expected refusal');
} catch (TransferFailure $e) {
    checkTransfer($e->curlCode === 9 && $e->replyCode === 550
        && !str_contains($e->getMessage(), 'INTERNAL-TEST-ONLY'), 'safe refusal');
}
$writer = storage('./', true);
$writer->ensureDirectory('nested');
$data = random_bytes(170013);
$writer->upload('nested/data.bin', $data);
checkTransfer($writer->read('nested/data.bin', strlen($data)) === $data, 'round trip');
checkTransfer($writer->readRange('nested/data.bin', 65536, 13000) === substr($data, 65536, 13000), 'range');
$writer->delete('nested/data.bin');
checkTransfer($writer->names('nested') === [], 'delete');
echo ($argv[2] ? 'FTPS' : 'FTP')." OK\n";
