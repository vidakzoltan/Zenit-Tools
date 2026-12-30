<?php
/** Hálózatmentes szerződéspróba a fájlátviteli klienshez. */
declare(strict_types=1);

use ZenitTools\FileTransfer\FtpStorage;
use ZenitTools\FileTransfer\TransferFailure;

require_once __DIR__.'/../src/FtpStorage.php';

function checkTransfer(bool $ok, string $test): void
{
    if (!$ok) throw new LogicException($test);
}

function rejected(callable $run, string $reason): void
{
    try { $run(); } catch (TransferFailure $e) {
        checkTransfer($e->reason === $reason, 'Unexpected failure '.$e->reason);
        return;
    }
    throw new LogicException('Expected '.$reason);
}

foreach ([''=>'/', 'a///b/'=>'/a/b', '\\two\\parts'=>'/two/parts', './a/b/'=>'./a/b', './'=>'./', '/'=>'/', '0'=>'/0'] as $raw=>$normal) {
    checkTransfer(FtpStorage::directory((string)$raw) === $normal, 'directory '.$raw);
}
checkTransfer(FtpStorage::directory('nested', false) === './nested', 'home-relative');
foreach (['a/../b', './a/./b', "bad\r\n", '../file', "a\0b", '/root/..', 'a\\..\\b'] as $raw) {
    rejected(fn()=>FtpStorage::directory($raw), 'path');
}
foreach (['dir/../x','/outside','dir//x',"x\n",'a\\x','./x',''] as $raw) {
    rejected(fn()=>FtpStorage::relative($raw), 'path');
}
foreach (['127.0.0.1','169.254.1.1','10.1.2.3','192.168.1.2','::1','224.0.0.1','100.64.1.1'] as $ip) {
    rejected(fn()=>FtpStorage::address(['1.1.1.1',$ip]), 'address');
}
foreach ([[9,550,'directory'],[19,550,'listing'],[67,530,'login'],[60,234,'certificate'],[13,425,'data'],[7,0,'connect']] as [$curl,$ftp,$why]) {
    $error = new TransferFailure('list',$curl,$ftp);
    checkTransfer($error->reason === $why && str_contains($error->getMessage(), 'cURL '.$curl), 'diagnostic');
}
rejected(fn()=>new FtpStorage('ftp://invalid.test',21,'test','fixture','/'), 'profile');
rejected(fn()=>new FtpStorage('127.0.0.1',21,'test','fixture','/'), 'address');
if (extension_loaded('curl')) {
    $reader = new FtpStorage('127.0.0.1',21,'test','fixture','/',publicOnly:false);
    rejected(fn()=>$reader->delete('file'), 'readonly');
    rejected(fn()=>$reader->upload('file','test'), 'readonly');
    rejected(fn()=>$reader->read('a/../file', 10), 'path');
    rejected(fn()=>$reader->readRange('file',-1,12), 'limit');
    checkTransfer(!str_contains(print_r($reader,true),'fixture'), 'secret in diagnostic');
}
$clock = new DateTimeImmutable('2027-01-01 01:00:00 UTC');
$stamp = new ReflectionMethod(FtpStorage::class, 'listTimestamp');
foreach ([
    'Dec 31 23:59' => '2026-12-31 23:59',
    'Jan  1 01:00' => '2027-01-01 01:00',
    'Dec 31 2023' => '2023-12-31 00:00',
    'Feb 31 23:59' => null,
    'Jan  1 25:00' => null,
] as $input => $expected) {
    $time = $expected === null ? 0 : (new DateTimeImmutable($expected.' UTC'))->getTimestamp();
    checkTransfer($stamp->invoke(null, $input, $clock) === $time, 'Unix LIST '.$input);
}
echo "File transfer contract OK\n";
