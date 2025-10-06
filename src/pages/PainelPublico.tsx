import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Monitor, Clock } from "lucide-react";

interface QueueItem {
  id: string;
  queue_number: number;
  status: string;
  services: {
    clients: {
      full_name: string;
    };
  };
}

const PainelPublico = () => {
  const [currentQueue, setCurrentQueue] = useState<QueueItem | null>(null);
  const [waitingQueue, setWaitingQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    fetchQueue();
    
    const channel = supabase
      .channel('queue-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, () => {
        fetchQueue();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchQueue = async () => {
    const today = new Date().toISOString().split('T')[0];

    const { data: current } = await supabase
      .from("queue")
      .select(`*, services (clients (full_name))`)
      .eq("queue_date", today)
      .eq("status", "attending")
      .order("called_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: waiting } = await supabase
      .from("queue")
      .select(`*, services (clients (full_name))`)
      .eq("queue_date", today)
      .eq("status", "waiting")
      .order("queue_number")
      .limit(10);

    setCurrentQueue(current);
    setWaitingQueue(waiting || []);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 p-8 animate-in fade-in duration-500">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="text-center animate-in slide-in-from-top duration-700">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="relative">
              <Monitor className="h-16 w-16 text-primary animate-pulse" />
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
            </div>
            <h1 className="text-6xl font-bold bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent animate-in slide-in-from-left duration-700">
              Painel de Senhas
            </h1>
          </div>
          <p className="text-2xl text-muted-foreground font-medium animate-in slide-in-from-bottom duration-700">Clínica Estética</p>
          <div className="flex items-center justify-center gap-2 mt-2 text-muted-foreground animate-in fade-in duration-1000 delay-300">
            <Clock className="h-4 w-4" />
            <p className="text-sm">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
          </div>
        </div>

        <Card className="bg-gradient-to-br from-primary via-secondary to-accent p-1 rounded-3xl shadow-2xl animate-in zoom-in duration-500 delay-150 hover:shadow-primary/50 transition-all">
          <CardContent className="bg-background p-12 rounded-3xl">
            <div className="text-center space-y-6">
              <div className="relative">
                <p className="text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  Atendendo Agora
                </p>
                <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-32 h-1 bg-gradient-to-r from-primary to-secondary rounded-full" />
              </div>
              <div className="bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 rounded-3xl p-12 backdrop-blur-sm border-2 border-primary/20 shadow-inner">
                {currentQueue ? (
                  <div className="animate-in zoom-in duration-300" key={currentQueue.id}>
                    <div className="text-[10rem] font-black bg-gradient-to-br from-primary via-secondary to-accent bg-clip-text text-transparent mb-6 drop-shadow-2xl animate-pulse leading-none">
                      {String(currentQueue.queue_number).padStart(3, '0')}
                    </div>
                    <div className="bg-background/80 backdrop-blur rounded-2xl p-6 shadow-lg border border-primary/10">
                      <p className="text-3xl font-semibold text-foreground">
                        {currentQueue.services.clients.full_name}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="text-7xl font-bold text-muted-foreground/30 animate-pulse">---</div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="animate-in slide-in-from-bottom duration-700 delay-300">
          <div className="relative mb-8">
            <h2 className="text-4xl font-bold text-center bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              Próximos na Fila
            </h2>
            <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-24 h-1 bg-gradient-to-r from-primary to-secondary rounded-full" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
            {waitingQueue.map((item, index) => (
              <Card 
                key={item.id} 
                className="group hover:shadow-2xl hover:shadow-primary/30 hover:-translate-y-2 transition-all duration-300 rounded-3xl bg-gradient-to-br from-card to-muted/30 border-2 border-primary/10 hover:border-primary/30 animate-in zoom-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <CardContent className="p-8 text-center">
                  <div className="text-6xl font-black bg-gradient-to-br from-primary to-secondary bg-clip-text text-transparent mb-3 group-hover:scale-110 transition-transform duration-300">
                    {String(item.queue_number).padStart(3, '0')}
                  </div>
                  <div className="bg-primary/5 rounded-xl p-3">
                    <p className="text-sm font-medium text-foreground truncate">
                      {item.services.clients.full_name}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {waitingQueue.length === 0 && (
            <Card className="p-16 text-center rounded-3xl bg-gradient-to-br from-muted/50 to-muted/20 border-2 border-dashed border-muted-foreground/20 animate-in fade-in duration-500">
              <Monitor className="h-20 w-20 mx-auto mb-4 text-muted-foreground/30 animate-pulse" />
              <p className="text-2xl font-semibold text-muted-foreground/60">Nenhuma senha aguardando</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default PainelPublico;
