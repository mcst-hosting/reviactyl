<?php
namespace App\Jobs\Server\Minecraft\Plugins;
use Illuminate\Contracts\Queue\ShouldQueue;
use App\Models\Server;
use Illuminate\Bus\Queueable;
use Illuminate\Queue\SerializesModels;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Container\Container;
use App\Repositories\Agent\DaemonFileRepository;
use App\Services\Minecraft\Plugins\ModrinthPluginService;
use App\Services\Minecraft\Plugins\CurseForgePluginService;
use App\Services\Minecraft\Plugins\SpigotMCPluginService;
use App\Services\Minecraft\Plugins\HangarPluginService;
class InstallPluginJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;
    /**
     * InstallPluginJob constructor.
     */
    public function __construct(
        public Server $server,
        public string $provider,
        public string $pluginId,
        public string $versionId
    ) {
    }
    /**
     * Run the job.
     */
    public function handle(
        DaemonFileRepository $repository,
        ModrinthPluginService $modrinth,
        CurseForgePluginService $curseforge,
        SpigotMCPluginService $spigot,
        HangarPluginService $hangar
    ) {
        $service = match ($this->provider) {
            'modrinth' => $modrinth,
            'curseforge' => $curseforge,
            'spigotmc' => $spigot,
            'hangar' => $hangar,
            default => throw new \InvalidArgumentException("Unknown plugin provider: {$this->provider}"),
        };
        $url = $service->getDownloadUrl($this->pluginId, $this->versionId);
        try {
            $repository->setServer($this->server)->createDirectory('plugins', '/');
        } catch (\Exception $e) {
        }
        $repository->setServer($this->server)->pull(
            $url,
            '/plugins',
            [
                'use_header' => false,
                'foreground' => true,
            ]
        );
    }
}
