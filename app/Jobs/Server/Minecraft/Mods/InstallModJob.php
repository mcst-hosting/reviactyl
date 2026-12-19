<?php
namespace App\Jobs\Server\Minecraft\Mods;
use Illuminate\Contracts\Queue\ShouldQueue;
use App\Models\Server;
use Illuminate\Bus\Queueable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use App\Repositories\Agent\DaemonFileRepository;
use App\Services\Minecraft\Mods\ModrinthModService;
use App\Services\Minecraft\Mods\CurseForgeModService;
class InstallModJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;
    /**
     * InstallModJob constructor.
     */
    public function __construct(
        public Server $server,
        public string $provider,
        public string $modId,
        public string $versionId
    ) {
    }
    /**
     * Run the job.
     */
    public function handle(
        DaemonFileRepository $repository,
        ModrinthModService $modrinth,
        CurseForgeModService $curseforge
    ) {
        $service = match ($this->provider) {
            'modrinth' => $modrinth,
            'curseforge' => $curseforge,
            default => throw new \InvalidArgumentException("Unknown mod provider: {$this->provider}"),
        };
        $url = $service->getDownloadUrl($this->modId, $this->versionId);
        try {
            $repository->setServer($this->server)->createDirectory('mods', '/');
        } catch (\Exception $e) {
        }
        $repository->setServer($this->server)->pull(
            $url,
            '/mods',
            [
                'use_header' => false,
                'foreground' => true,
            ]
        );
    }
}
